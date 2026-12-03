import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { validateGameProgressStructure } from '../../game/model/game.progress.structure';
import {
	SectionGameGradingMethod,
	SectionGameGradingRule,
	type SectionGameGradingRuleConfig,
} from '../model/section.game.grading.rule.entity';
import { InstructorUserRepository } from '../repository/instructor.user.repository';
import { SectionGameGradingRuleRepository } from '../repository/section.game.grading.rule.repository';
import { SectionGameListingRepository } from '../repository/section.game.listing.repository';
import { RecalculateSectionGameGradesCommand } from './recalculate.section.game.grades.command';

export type CreateSectionGameGradingRuleCommandData = {
	sectionGameListingId: string;
	sectionId: string;
	config: SectionGameGradingRuleConfig;
	userId: string;
};

@Injectable()
export class CreateSectionGameGradingRuleCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly instructorUserRepository: InstructorUserRepository,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly ruleRepository: SectionGameGradingRuleRepository,
		private readonly recalculateSectionGameGradesCommand: RecalculateSectionGameGradesCommand,
	) {}

	async execute(data: CreateSectionGameGradingRuleCommandData): Promise<SectionGameGradingRule> {
		validateGradingRuleConfig(data.config);

		return this.unitOfWork.transactional(async () => {
			const link = await this.instructorUserRepository.findByUserId(data.userId);
			const sectionGameListing = link && await this.listingRepository.findForInstructor(
				data.sectionGameListingId, data.sectionId, link.instructor.id!, LockMode.PESSIMISTIC_WRITE,
			);
			if (!sectionGameListing) {
				throw new NotFoundException('Section game listing not found.');
			}
			if (sectionGameListing.isExpired()) {
				throw new BadRequestException('Grading rules cannot be changed after the section game expires.');
			}
			const progressStructure = sectionGameListing.gameVersion.progressStructure;
			if (!progressStructure || progressStructure.schemaVersion !== data.config.progressSchemaVersion) {
				throw new BadRequestException('Grading rule must match the configured GameVersion progress structure.');
			}
			const structureValidationError = validateGameProgressStructure(progressStructure);
			if (structureValidationError) {
				throw new BadRequestException(structureValidationError);
			}
			const sectionByIndex = new Map(progressStructure.sectionList.map((section) => [section.sectionIndex, section]));
			for (const sectionIndex of data.config.sectionIndexList) {
				const section = sectionByIndex.get(sectionIndex);
				if (!section) {
					throw new BadRequestException(`Unknown GameVersion section index: ${sectionIndex}.`);
				}
				if (data.config.method === SectionGameGradingMethod.POINTS
					&& !section.metricList.some((metric) => metric.pointsPossible !== undefined)) {
					throw new BadRequestException(`Section ${sectionIndex} has no gradeable point metric.`);
				}
			}

			const latestGradingRule = await this.ruleRepository.findLatest(data.sectionGameListingId);
			const nextGradingRule = await this.ruleRepository.save(this.ruleRepository.create({
				sectionGameListing,
				config: data.config,
				createdBy: data.userId,
				revision: (latestGradingRule?.revision ?? 0) + 1,
			}));
			await this.recalculateSectionGameGradesCommand.execute(nextGradingRule, sectionGameListing.endAt);
			return nextGradingRule;
		});
	}

}

function validateGradingRuleConfig(config: SectionGameGradingRuleConfig): void {
	if (config.schemaVersion !== 1 || !Number.isInteger(config.progressSchemaVersion) || config.progressSchemaVersion < 1) {
		throw new BadRequestException('Unsupported grading or progress schema version.');
	}
	if (!Number.isFinite(config.scoreMaximum) || config.scoreMaximum <= 0) {
		throw new BadRequestException('Grading score maximum must be greater than zero.');
	}
	if (new Set(config.sectionIndexList).size !== config.sectionIndexList.length) {
		throw new BadRequestException('Grading section indices must be unique.');
	}
	if (config.method === SectionGameGradingMethod.POINTS && config.sectionIndexList.length === 0) {
		throw new BadRequestException('Points grading requires at least one section.');
	}
	if (config.method === SectionGameGradingMethod.COMPLETION_THRESHOLD
		&& (config.completionThresholdPercent === undefined
			|| !Number.isFinite(config.completionThresholdPercent)
			|| config.completionThresholdPercent < 0
			|| config.completionThresholdPercent > 100)) {
		throw new BadRequestException('Completion threshold must be between zero and one hundred.');
	}
}