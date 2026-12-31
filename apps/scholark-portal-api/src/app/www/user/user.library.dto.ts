import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsIn,
	IsOptional,
	IsUUID
} from 'class-validator';

import { UserLibraryItem } from '../../core/feature/catalog/query/get.user.library.query';
import {
	type GameProgressMetricDefinition,
	type GameProgressSectionDefinition,
	type GameProgressStructure,
	POWER_SCORE_METRIC_KEY,
} from '../../core/feature/game/model/game.progress.structure';
import type { GameProgressSection, GameProgressSummary } from '../../core/feature/gameplay/model/game.progress.snapshot.entity';
import {
	type GameGradeActivityProgress,
	type GameGradeProgress,
	type GameGradeResultContent,
	type GameGradeSectionResult,
} from '../../core/feature/grading/model/game.grade.result.entity';
import { type GradeCalculationState,gradeCalculationState } from '../../core/feature/grading/query/find.effective.grade.results';
import { resolveGradingStructure } from '../../core/feature/grading/service/resolve.grade.progress';
import { AssignmentRequirementsResponseDto } from '../catalog/section-game-listing.dto';
import { PortalListQueryDto, PortalListResponseDto } from '../portal.list.dto';

export class UserLibraryQueryDto extends PortalListQueryDto {

	@ApiPropertyOptional({ enum: ['section'] })
	@IsOptional()
	@IsIn(['section'])
	scope?: string;

	@ApiPropertyOptional({ enum: ['summary'] })
	@IsOptional()
	@IsIn(['summary'])
	view?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

}

class UserLibraryProgressSummaryResponseDto implements GameProgressSummary {

	@ApiPropertyOptional({ type: Number, nullable: true })
	playTimeSeconds?: number | null;

	@ApiPropertyOptional({ nullable: true })
	sessionCount?: number | null;

	@ApiPropertyOptional({ type: Number, minimum: 0, maximum: 100, nullable: true })
	completionPercent?: number | null;

	@ApiPropertyOptional({ nullable: true })
	completed?: boolean | null;

	@ApiPropertyOptional({ type: Object, nullable: true })
	metrics?: Record<string, number | null> | null;

}

class UserLibraryProgressSectionResponseDto implements GameProgressSection {

	@ApiProperty({ maxLength: 200 })
	sectionIndex!: string;

	@ApiPropertyOptional({ minimum: 0, maximum: 100, type: Number, nullable: true })
	completionPercent?: number | null;

	@ApiPropertyOptional({ nullable: true })
	completed?: boolean | null;

	@ApiPropertyOptional({ type: Object, nullable: true })
	metrics?: Record<string, number | null> | null;

}

class UserLibraryProgressResponseDto {

	@ApiProperty({ minimum: 1 })
	schemaVersion!: number;

	@ApiPropertyOptional({ enum: ['complete', 'incomplete', 'unknown', 'incompatible'] })
	state?: string;

	@ApiProperty({ type: String, format: 'date-time' })
	updatedAt!: Date;

	@ApiPropertyOptional({ type: UserLibraryProgressSummaryResponseDto, nullable: true })
	summary?: UserLibraryProgressSummaryResponseDto | null;

	@ApiPropertyOptional({ type: [UserLibraryProgressSectionResponseDto] })
	sectionList?: UserLibraryProgressSectionResponseDto[];

}

class UserLibraryProgressMetricDefinitionResponseDto implements GameProgressMetricDefinition {

	@ApiProperty({ maxLength: 120 })
	key!: string;

	@ApiProperty({ maxLength: 200 })
	label!: string;

	@ApiPropertyOptional({ minimum: 0.01, type: Number })
	pointsPossible?: number;

}

class UserLibraryProgressStructureSectionResponseDto implements GameProgressSectionDefinition {

	@ApiProperty({ maxLength: 200 })
	sectionIndex!: string;

	@ApiProperty({ maxLength: 200 })
	label!: string;

	@ApiProperty({ type: [UserLibraryProgressMetricDefinitionResponseDto] })
	metricList!: UserLibraryProgressMetricDefinitionResponseDto[];

}

class UserLibraryProgressStructureResponseDto implements GameProgressStructure {

	@ApiProperty({ minimum: 1 })
	schemaVersion!: number;

	@ApiProperty({ type: [UserLibraryProgressStructureSectionResponseDto] })
	sectionList!: UserLibraryProgressStructureSectionResponseDto[];

}

class UserLibraryGradeSectionResultResponseDto implements GameGradeSectionResult {

	@ApiProperty({ maxLength: 200 })
	sectionIndex!: string;

	@ApiProperty({ maxLength: 200 })
	label!: string;

	@ApiProperty({ type: Number })
	points!: number;

	@ApiProperty({ type: Number })
	pointsPossible!: number;

	@ApiProperty({ type: Number })
	percentage!: number;

}

class UserLibraryGradeResultContentResponseDto implements GameGradeResultContent {

	@ApiProperty({ type: Number, nullable: true })
	scoreGiven!: number | null;

	@ApiPropertyOptional()
	letterGrade?: string;

	@ApiPropertyOptional({ enum: ['pass', 'fail'] })
	passFail?: 'pass' | 'fail';

	@ApiProperty({ type: Number })
	scoreMaximum!: number;

	@ApiProperty({ type: Number, nullable: true })
	percentage!: number | null;

	@ApiProperty({ enum: ['unknown', 'in_progress', 'completed'] })
	activityProgress!: GameGradeActivityProgress;

	@ApiProperty({ enum: ['not_ready', 'pending', 'fully_graded', 'incompatible'] })
	gradingProgress!: GameGradeProgress;

	@ApiProperty({ type: [UserLibraryGradeSectionResultResponseDto] })
	sectionResultList!: UserLibraryGradeSectionResultResponseDto[];

}

class UserLibraryGradeResultResponseDto {

	@ApiProperty()
	isFinal!: boolean;

	@ApiProperty()
	ruleRevision!: number;

	@ApiProperty({ type: UserLibraryGradeResultContentResponseDto })
	content!: UserLibraryGradeResultContentResponseDto;

	@ApiProperty({ format: 'date-time', type: String })
	createdAt!: Date;

}

class UserLibraryGameResponseDto {

	@ApiProperty()
	id!: string;

	@ApiProperty()
	title!: string;

	@ApiProperty()
	slug!: string;

}

class UserLibraryVersionResponseDto {

	@ApiProperty()
	id!: string;

	@ApiProperty()
	publisherVersion!: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	@ApiPropertyOptional({ type: String, format: 'uri', nullable: true })
	runUrl?: string | null;

	@ApiPropertyOptional({ type: UserLibraryProgressStructureResponseDto })
	progressStructure?: GameProgressStructure;

}

class UserLibraryInstitutionResponseDto {

	@ApiProperty()
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

class UserLibrarySectionResponseDto {

	@ApiProperty()
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty({ type: UserLibraryInstitutionResponseDto })
	institution!: UserLibraryInstitutionResponseDto;

}

class UserLibraryItemResponseDto {

	@ApiPropertyOptional({ format: 'date-time', type: String })
	gradingEndAt?: Date;

	@ApiPropertyOptional({ type: AssignmentRequirementsResponseDto })
	requirements?: AssignmentRequirementsResponseDto;

	@ApiProperty()
	id!: string;

	@ApiProperty({ type: UserLibraryGameResponseDto })
	game!: UserLibraryGameResponseDto;

	@ApiProperty({ type: UserLibraryVersionResponseDto })
	gameVersion!: UserLibraryVersionResponseDto;

	@ApiProperty()
	language!: string;

	@ApiProperty()
	courseType!: string;

	@ApiPropertyOptional()
	customizationId?: string;

	@ApiPropertyOptional({ type: UserLibrarySectionResponseDto })
	section?: UserLibrarySectionResponseDto;

	@ApiPropertyOptional()
	sectionGameListingId?: string;

	@ApiProperty()
	startAt!: Date;

	@ApiProperty()
	endAt!: Date;

	@ApiProperty()
	createdAt!: Date;

	@ApiProperty()
	isActive!: boolean;

	@ApiProperty({ enum: ['active', 'scheduled', 'expired'] })
	status!: 'active' | 'scheduled' | 'expired';

	@ApiProperty()
	acquisitionMechanism!: string;

	@ApiPropertyOptional({ type: UserLibraryProgressResponseDto })
	progress?: UserLibraryProgressResponseDto;

	@ApiPropertyOptional({ type: UserLibraryGradeResultResponseDto })
	gradeResult?: UserLibraryGradeResultResponseDto;

	@ApiProperty({ enum: ['unassigned', 'live', 'pending', 'final', 'needs_review'] })
	gradeCalculationState!: GradeCalculationState;

}

export class UserLibraryResponseDto extends PortalListResponseDto {

	@ApiPropertyOptional({ type: [UserLibraryInstitutionResponseDto] })
	institutionList?: UserLibraryInstitutionResponseDto[];

	@ApiPropertyOptional({ format: 'uuid' })
	recentInstitutionId?: string;

	@ApiProperty({ type: [UserLibraryItemResponseDto] })
	itemList!: UserLibraryItemResponseDto[];

	static fromQueryResult(result: UserLibraryItem[], summaryOnly = false): UserLibraryResponseDto {
		const now = result[0]?.referenceDate ?? new Date();

		return {
			itemList: result.map(({ license, acquisition, progressSnapshot, gradeResult, gradingRule }) => {
				const sectionGameListing = license.sectionGameListing;
				const calculationState = gradeCalculationState(license, gradingRule, gradeResult, now);

				return {
					section: sectionGameListing ? {
						id: sectionGameListing.section.id!,
						name: sectionGameListing.section.name,
						slug: sectionGameListing.section.slug,
						institution: {
							id: sectionGameListing.section.institution.id!,
							name: sectionGameListing.section.institution.name,
							slug: sectionGameListing.section.institution.slug,
						},
					} : undefined,
					sectionGameListingId: sectionGameListing?.id,
					gradingEndAt: sectionGameListing?.endAt,
					requirements: AssignmentRequirementsResponseDto.fromRule(gradingRule, gradingRule ? resolveGradingStructure(gradingRule, license.gameVersion) : undefined),
					customizationId: license.customization?.id,
					endAt: license.endAt,
					createdAt: license.createdAt!,
					game: {
						id: license.gameVersion.game.id!,
						slug: license.gameVersion.game.slug,
						title: license.gameVersion.game.title,
					},
					gameVersion: {
						id: license.gameVersion.id!,
						progressStructure: summaryOnly || !license.gameVersion.progressStructure ? undefined : {
							...license.gameVersion.progressStructure,
							sectionList: license.gameVersion.progressStructure.sectionList.map((section) => ({
								...section,
								metricList: section.metricList.filter((metric) => metric.key !== POWER_SCORE_METRIC_KEY),
							})),
						},
						publisherVersion: license.gameVersion.publisherVersion,
						supportedUntil: license.gameVersion.supportedUntil ?? undefined,
						runUrl: license.gameVersion.runUrl,
					},
					id: license.id!,
					isActive: license.isActive(now),
					language: license.language,
					courseType: license.courseType,
					startAt: license.startAt,
					status: license.isActive(now) ? 'active' : license.startAt > now ? 'scheduled' : 'expired',
					acquisitionMechanism: acquisition?.mechanism ?? 'unknown',
					progress: progressSnapshot ? {
						...(summaryOnly ? { summary: { completed: progressSnapshot.content.summary?.completed, completionPercent: progressSnapshot.displayCompletion } } : {
							...progressSnapshot.content,
							sectionList: progressSnapshot.content.sectionList?.map((section) => ({
								...section,
								metrics: section.metrics && Object.fromEntries(
									Object.entries(section.metrics).filter(([key]) => key !== POWER_SCORE_METRIC_KEY),
								),
							})),
						}),
						state: progressSnapshot.progressState,
						schemaVersion: progressSnapshot.schemaVersion,
						updatedAt: progressSnapshot.updatedAt!,
					} : undefined,
					gradeCalculationState: calculationState,
					gradeResult: gradeResult ? {
						content: summaryOnly ? { ...gradeResult.content, sectionResultList: [] } : gradeResult.content,
						isFinal: calculationState === 'final',
						ruleRevision: gradeResult.ruleRevision,
						createdAt: gradeResult.createdAt!,
					} : undefined,
				};
			}),
		};
	}

}
