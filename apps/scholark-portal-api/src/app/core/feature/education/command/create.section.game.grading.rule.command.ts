import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { validateGameProgressStructure } from '../../game/model/game.progress.structure';
import { User } from '../../user/model/user.entity';
import {
	SectionGameGradingMethod,
	SectionGameGradingRule,
	type SectionGameGradingRuleConfig,
} from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { GetInstructorSectionQuery } from '../query/get.instructor.portal.query';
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
		private readonly entityManager: EntityManager,
		private readonly getInstructorSectionQuery: GetInstructorSectionQuery,
		private readonly recalculateSectionGameGradesCommand: RecalculateSectionGameGradesCommand,
	) {}

	async execute(data: CreateSectionGameGradingRuleCommandData): Promise<SectionGameGradingRule> {
		validateGradingRuleConfig(data.config);

		const sectionResult = await this.getInstructorSectionQuery.execute(data.userId, data.sectionId);
		const sectionGameListing = sectionResult?.sectionGameListingList.find((listing) => listing.id === data.sectionGameListingId);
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

		const gradingRule = await this.entityManager.transactional(async (transactionalEntityManager) => {
			const sectionGameListing = await transactionalEntityManager.findOne(
				SectionGameListing,
				{ id: data.sectionGameListingId, section: data.sectionId },
				{ lockMode: LockMode.PESSIMISTIC_WRITE },
			);
			if (!sectionGameListing) {
				throw new NotFoundException('Section game listing not found.');
			}
			if (sectionGameListing.isExpired()) {
				throw new BadRequestException('Grading rules cannot be changed after the section game expires.');
			}

			const latestGradingRule = await transactionalEntityManager.findOne(
				SectionGameGradingRule,
				{ sectionGameListing },
				{ orderBy: { revision: 'DESC' } },
			);
			const nextRevision = (latestGradingRule?.revision ?? 0) + 1;
			const nextGradingRule = transactionalEntityManager.create(SectionGameGradingRule, {
				sectionGameListing,
				config: data.config,
				createdBy: transactionalEntityManager.getReference(User, data.userId),
				revision: nextRevision,
			});

			transactionalEntityManager.persist(nextGradingRule);
			await transactionalEntityManager.flush();
			return nextGradingRule;
		});

		await this.recalculateSectionGameGradesCommand.execute(data.sectionGameListingId);
		return gradingRule;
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