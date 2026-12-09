import { isDeepStrictEqual } from 'node:util';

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
	) {}

	async execute(data: CreateSectionGameGradingRuleCommandData): Promise<SectionGameGradingRule> {
		const config: SectionGameGradingRuleConfig = JSON.parse(JSON.stringify(data.config));
		validateGradingRuleConfig(config);

		return this.unitOfWork.transactional(async () => {
			const link = await this.instructorUserRepository.findByUserId(data.userId);
			const sectionGameListing = link && await this.listingRepository.findForInstructor(
				data.sectionGameListingId, data.sectionId, link.instructor.id!, LockMode.PESSIMISTIC_WRITE,
			);
			if (!sectionGameListing) {
				throw new NotFoundException('Section game listing not found.');
			}
			const existingRule = await this.ruleRepository.findForListing(data.sectionGameListingId);
			if (existingRule && isDeepStrictEqual(existingRule.config, config)) {
				return existingRule;
			}
			const createdAt = new Date();
			const progressStructure = sectionGameListing.gameVersion.progressStructure;
			if (!progressStructure || progressStructure.schemaVersion !== config.progressSchemaVersion) {
				throw new BadRequestException('Grading rule must match the configured GameVersion progress structure.');
			}
			const structureValidationError = validateGameProgressStructure(progressStructure);
			if (structureValidationError) {
				throw new BadRequestException(structureValidationError);
			}
			const sectionByIndex = new Map(progressStructure.sectionList.map((section) => [section.sectionIndex, section]));
			for (const sectionIndex of config.sectionIndexList) {
				const section = sectionByIndex.get(sectionIndex);
				if (!section) {
					throw new BadRequestException(`Unknown GameVersion section index: ${sectionIndex}.`);
				}
				if (config.method === SectionGameGradingMethod.POINTS
					&& !section.metricList.some((metric) => metric.pointsPossible !== undefined)) {
					throw new BadRequestException(`Section ${sectionIndex} has no gradeable point metric.`);
				}
			}

			const rule = existingRule ?? this.ruleRepository.create({
				sectionGameListing,
				config,
				createdBy: data.userId,
				createdAt,
			});
			rule.config = config;
			await this.ruleRepository.save(rule);
			if (sectionGameListing.isExpired(createdAt)) {
				await this.listingRepository.queueGradeRecalculation(sectionGameListing.id!);
			}
			return rule;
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
	if (config.sectionIndexList.some((index) => config.sectionIndexList.some((parent) => index.startsWith(`${parent}.`)))) {
		throw new BadRequestException('Select a section or its descendants individually.');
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