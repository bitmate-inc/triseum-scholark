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
import { resolveGradingStructure } from '../service/resolve.grade.progress';
import { gradePointUnits } from '../service/section.game.grading.calculator';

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
			const progressStructure = existingRule?.config.progressSchemaVersion === config.progressSchemaVersion
				? resolveGradingStructure(existingRule, sectionGameListing.gameVersion)
				: sectionGameListing.gameVersion.progressStructure;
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
			}

			const rule = existingRule ?? this.ruleRepository.create({
				sectionGameListing,
				config,
				createdBy: data.userId,
				createdAt,
			});
			if (existingRule) {
				rule.revision++;
				rule.updatedBy = this.ruleRepository.getEditor(data.userId);
				rule.updatedAt = createdAt;
			}
			rule.config = config;
			rule.progressStructure = structuredClone(progressStructure);
			sectionGameListing.resetGradeFreeze();
			await this.ruleRepository.save(rule);
			return rule;
		});
	}

}

function validateGradingRuleConfig(config: SectionGameGradingRuleConfig): void {
	if (config.schemaVersion !== 1 || !Number.isInteger(config.progressSchemaVersion) || config.progressSchemaVersion < 1) {
		throw new BadRequestException('Unsupported grading or progress schema version.');
	}
	if (!Number.isSafeInteger(gradePointUnits(config.scoreMaximum)) || config.scoreMaximum <= 0) {
		throw new BadRequestException('Grading score maximum must be greater than zero.');
	}
	if (new Set(config.sectionIndexList).size !== config.sectionIndexList.length) {
		throw new BadRequestException('Grading section indices must be unique.');
	}
	if (config.sectionIndexList.some((index) => config.sectionIndexList.some((parent) => index.startsWith(`${parent}.`)))) {
		throw new BadRequestException('Select a section or its descendants individually.');
	}
	if (config.method !== SectionGameGradingMethod.COMPLETION_POINTS || config.completionThresholdPercent !== undefined) {
		throw new BadRequestException('Grading rules can only award points per completed level.');
	}
	const entries = Object.entries(config.levelPoints ?? {});
	if (entries.length === 0 || entries.length !== config.sectionIndexList.length
		|| entries.some(([index, points]) => !config.sectionIndexList.includes(index) || !Number.isSafeInteger(gradePointUnits(points)) || points <= 0)
		|| entries.reduce((sum, [, points]) => sum + gradePointUnits(points), 0) !== gradePointUnits(config.scoreMaximum)) {
		throw new BadRequestException('Enter positive points with up to six decimal places for each selected level. The total must equal the score maximum.');
	}
	if (Boolean(config.letterGradeRanges?.length) === Boolean(config.passFailRanges?.length)) {
		throw new BadRequestException('Configure either letter-grade ranges or pass/fail ranges.');
	}
	for (const ranges of [config.letterGradeRanges, config.passFailRanges]) {
		if (!ranges) continue;
		if (ranges.some((range) => !range || typeof range !== 'object')) {
			throw new BadRequestException('Enter a valid minimum, maximum, and value for each range.');
		}
		const sorted = [...ranges].sort((a, b) => a.minimum - b.minimum);
		if (sorted.some((range, index) => !range || !Number.isSafeInteger(gradePointUnits(range.minimum)) || !Number.isSafeInteger(gradePointUnits(range.maximum))
			|| range.minimum < 0 || range.maximum > config.scoreMaximum || range.minimum > range.maximum
			|| (index > 0 && sorted[index - 1]!.maximum >= range.minimum))) {
			throw new BadRequestException('Grade point ranges must be within the score maximum and cannot overlap.');
		}
	}
	if (config.letterGradeRanges?.some(({ value }) => typeof value !== 'string' || !value.trim() || value.length > 12)
		|| config.passFailRanges?.some(({ value }) => value !== 'pass' && value !== 'fail')) {
		throw new BadRequestException('Enter a letter grade or pass/fail for each range.');
	}
}
