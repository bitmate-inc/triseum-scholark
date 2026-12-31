import {
	ApiProperty,
	ApiPropertyOptional,
	OmitType
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	ArrayMaxSize,
	ArrayUnique,
	Equals,
	IsArray,
	IsEmail,
	IsEnum,
	IsIn,
	IsInt,
	IsNumber,
	IsObject,
	IsOptional,
	IsString,
	IsUUID,
	Matches,
	Max,
	MaxLength,
	Min,
	ValidateNested,
} from 'class-validator';

import type { Course } from '../../core/feature/education/model/course.entity';
import { Instructor } from '../../core/feature/education/model/instructor.entity';
import { Section } from '../../core/feature/education/model/section.entity';
import { getSectionListingAvailability } from '../../core/feature/education/model/section.game.availability';
import { SectionGameListing,SectionGameListingDesignatedPayor  } from '../../core/feature/education/model/section.game.listing.entity';
import type {
	GetInstructorSectionListResult,
	GetInstructorSectionResult,
	InstructorListingCounts
} from '../../core/feature/education/query/get.instructor.portal.query';
import { GameLicense } from '../../core/feature/game/model/game.license.entity';
import type {
	GameProgressMetricDefinition,
	GameProgressSectionDefinition,
	GameProgressStructure,
} from '../../core/feature/game/model/game.progress.structure';
import {
	type GameProgressSection,
	GameProgressSnapshot,
	type GameProgressSummary,
} from '../../core/feature/gameplay/model/game.progress.snapshot.entity';
import {
	type GameGradeActivityProgress,
	type GameGradeProgress,
	type GameGradeResultContent,
	type GameGradeSectionResult,
} from '../../core/feature/grading/model/game.grade.result.entity';
import { SectionGameGradingMethod, SectionGameGradingRule } from '../../core/feature/grading/model/section.game.grading.rule.entity';
import {
	type EffectiveGradeResult,
	type GradeCalculationState,
	gradeCalculationState
} from '../../core/feature/grading/query/find.effective.grade.results';
import { resolveGradingStructure } from '../../core/feature/grading/service/resolve.grade.progress';
import { MoneyDto } from '../catalog/game.dto';
import { PortalListQueryDto, PortalListResponseDto } from '../portal.list.dto';

export class InstructorSectionListQueryDto extends PortalListQueryDto {

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	sectionId?: string;

	@ApiPropertyOptional()
	@IsOptional()
	@IsString()
	search?: string;

	@ApiPropertyOptional({ enum: ['all', 'current', 'upcoming', 'previous'] })
	@IsOptional()
	@IsIn(['all', 'current', 'upcoming', 'previous'])
	term?: 'all' | 'current' | 'upcoming' | 'previous';

}

class GradePointRangeDto {

	@ApiProperty()
	@IsNumber()
	minimum!: number;

	@ApiProperty()
	@IsNumber()
	maximum!: number;

	@ApiProperty()
	@IsString()
	value!: string;

}

class PassFailPointRangeDto extends GradePointRangeDto {

	@ApiProperty({ enum: ['pass', 'fail'] })
	@IsIn(['pass', 'fail'])
	declare value: 'pass' | 'fail';

}

export class EmailSectionAcquisitionLinkRequestDto {

	@ApiProperty({ format: 'email', maxLength: 254 })
	@IsEmail()
	@MaxLength(254)
	email!: string;

	@ApiProperty({ enum: ['en', 'es'] })
	@IsIn(['en', 'es'])
	locale!: 'en' | 'es';

}

export class CreateInstructorSectionGameGradingRuleRequestDto {

	@ApiPropertyOptional({ type: Object })
	@IsOptional()
	@IsObject()
	levelPoints?: Record<string, number>;

	@ApiPropertyOptional({ type: [GradePointRangeDto] })
	@IsOptional()
	@IsArray()
	@ArrayMaxSize(50)
	@ValidateNested({ each: true })
	@Type(() => GradePointRangeDto)
	letterGradeRanges?: GradePointRangeDto[];

	@ApiPropertyOptional({ type: [PassFailPointRangeDto] })
	@IsOptional()
	@IsArray()
	@ArrayMaxSize(50)
	@ValidateNested({ each: true })
	@Type(() => PassFailPointRangeDto)
	passFailRanges?: PassFailPointRangeDto[];

	@ApiProperty({ minimum: 1 })
	@IsInt()
	@Min(1)
	schemaVersion!: number;

	@ApiProperty({ minimum: 1 })
	@IsInt()
	@Min(1)
	progressSchemaVersion!: number;

	@ApiProperty({ enum: SectionGameGradingMethod })
	@IsEnum(SectionGameGradingMethod)
	method!: SectionGameGradingMethod;

	@ApiProperty({ type: [String], maxItems: 100, pattern: '^(0|[1-9]\\d*)(\\.(0|[1-9]\\d*))*$' })
	@IsArray()
	@ArrayMaxSize(100)
	@ArrayUnique()
	@IsString({ each: true })
	@Matches(/^(0|[1-9]\d*)(\.(0|[1-9]\d*))*$/, { each: true })
	@MaxLength(200, { each: true })
	sectionIndexList!: string[];

	@ApiProperty({ minimum: 0.01, type: Number })
	@IsNumber({ allowNaN: false, allowInfinity: false })
	@Min(0.01)
	scoreMaximum!: number;

	@ApiPropertyOptional({ minimum: 0, maximum: 100, type: Number })
	@IsOptional()
	@IsNumber({ allowNaN: false, allowInfinity: false })
	@Min(0)
	@Max(100)
	completionThresholdPercent?: number;

}

export class SaveInstructorLevelGradingRuleRequestDto extends OmitType(
	CreateInstructorSectionGameGradingRuleRequestDto,
	['method', 'levelPoints', 'completionThresholdPercent'] as const,
) {

	@ApiProperty({ enum: [SectionGameGradingMethod.COMPLETION_POINTS] })
	@Equals(SectionGameGradingMethod.COMPLETION_POINTS)
	method!: SectionGameGradingMethod.COMPLETION_POINTS;

	@ApiProperty({ type: Object })
	@IsObject()
	levelPoints!: Record<string, number>;

}

export class InstructorSectionGameGradingRuleResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	revision!: number;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	updatedAt?: Date;

	@ApiProperty({ type: CreateInstructorSectionGameGradingRuleRequestDto })
	config!: CreateInstructorSectionGameGradingRuleRequestDto;

	@ApiProperty({ format: 'date-time' })
	createdAt!: Date;

	static fromEntity(gradingRule: SectionGameGradingRule): InstructorSectionGameGradingRuleResponseDto {
		return {
			config: gradingRule.config,
			revision: gradingRule.revision,
			updatedAt: gradingRule.updatedAt,
			createdAt: gradingRule.createdAt!,
			id: gradingRule.id!,
		};
	}

}

class InstructorProgressSummaryResponseDto implements GameProgressSummary {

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

class InstructorProgressSectionResponseDto implements GameProgressSection {

	@ApiProperty({ maxLength: 200 })
	sectionIndex!: string;

	@ApiPropertyOptional({ type: Number, minimum: 0, maximum: 100, nullable: true })
	completionPercent?: number | null;

	@ApiPropertyOptional({ nullable: true })
	completed?: boolean | null;

	@ApiPropertyOptional({ type: Object, nullable: true })
	metrics?: Record<string, number | null> | null;

}

class InstructorProgressMetricDefinitionResponseDto implements GameProgressMetricDefinition {

	@ApiProperty({ maxLength: 120 })
	key!: string;

	@ApiProperty({ maxLength: 200 })
	label!: string;

	@ApiPropertyOptional({ minimum: 0.01, type: Number })
	pointsPossible?: number;

}

class InstructorProgressStructureSectionResponseDto implements GameProgressSectionDefinition {

	@ApiProperty({ maxLength: 200, pattern: '^(0|[1-9]\\d*)(\\.(0|[1-9]\\d*))*$' })
	sectionIndex!: string;

	@ApiProperty({ maxLength: 200 })
	label!: string;

	@ApiProperty({ type: [InstructorProgressMetricDefinitionResponseDto] })
	metricList!: InstructorProgressMetricDefinitionResponseDto[];

}

class InstructorProgressStructureResponseDto implements GameProgressStructure {

	@ApiProperty({ minimum: 1 })
	schemaVersion!: number;

	@ApiProperty({ type: [InstructorProgressStructureSectionResponseDto] })
	sectionList!: InstructorProgressStructureSectionResponseDto[];

}

class InstructorProgressResponseDto {

	@ApiProperty({ minimum: 1 })
	schemaVersion!: number;

	@ApiPropertyOptional({ enum: ['complete', 'incomplete', 'unknown', 'incompatible'] })
	state?: string;

	@ApiProperty({ type: String, format: 'date-time' })
	updatedAt!: Date;

	@ApiPropertyOptional({ type: InstructorProgressSummaryResponseDto, nullable: true })
	summary?: InstructorProgressSummaryResponseDto | null;

	@ApiPropertyOptional({ type: [InstructorProgressSectionResponseDto] })
	sectionList?: InstructorProgressSectionResponseDto[];

}

class InstructorGradeSectionResultResponseDto implements GameGradeSectionResult {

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

class InstructorGradeResultContentResponseDto implements GameGradeResultContent {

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

	@ApiProperty({ type: [InstructorGradeSectionResultResponseDto] })
	sectionResultList!: InstructorGradeSectionResultResponseDto[];

}

class InstructorGradeResultResponseDto {

	@ApiProperty()
	isFinal!: boolean;

	@ApiProperty()
	ruleRevision!: number;

	@ApiProperty({ type: InstructorGradeResultContentResponseDto })
	content!: InstructorGradeResultContentResponseDto;

	@ApiProperty({ type: String, format: 'date-time' })
	createdAt!: Date;

}

class InstructorInstitutionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	static fromEntity(institution: Section['institution']): InstructorInstitutionResponseDto {
		return { id: institution.id!, name: institution.name, slug: institution.slug };
	}

}

export class InstructorProfileResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	static fromEntity(instructor: Instructor): InstructorProfileResponseDto {
		return { id: instructor.id!, name: instructor.name, slug: instructor.slug };
	}

}

class InstructorCourseResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	static fromEntity(course: Course): InstructorCourseResponseDto {
		return { id: course.id!, name: course.name };
	}

}

class InstructorSectionGameListingSummaryResponseDto {

	@ApiProperty({ format: 'date-time', type: String })
	startAt!: Date;

	@ApiProperty({ format: 'date-time', type: String })
	endAt!: Date;

	@ApiProperty({ enum: SectionGameListingDesignatedPayor, enumName: 'SectionGameListingDesignatedPayor' })
	designatedPayor!: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ type: MoneyDto })
	price?: MoneyDto;

	@ApiProperty()
	isAvailable!: boolean;

	@ApiProperty()
	hasGradingRule!: boolean;

	@ApiProperty()
	isGradingFinalized!: boolean;

	@ApiProperty()
	studentCount!: number;

	@ApiProperty()
	reportingCount!: number;

	@ApiProperty()
	isPreviousRevision!: boolean;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	gameTitle!: string;

	@ApiProperty()
	publisherVersion!: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	static fromEntity(sectionGameListing: SectionGameListing, counts?: InstructorListingCounts): InstructorSectionGameListingSummaryResponseDto {
		return {
			startAt: sectionGameListing.startAt,
			endAt: sectionGameListing.endAt,
			designatedPayor: sectionGameListing.designatedPayor,
			price: sectionGameListing.price ?? undefined,
			isAvailable: getSectionListingAvailability(sectionGameListing).state === 'live',
			hasGradingRule: counts?.hasGradingRule ?? false,
			isGradingFinalized: !!sectionGameListing.gradesFrozenAt,
			studentCount: counts?.studentCount ?? 0,
			reportingCount: counts?.reportingCount ?? 0,
			gameTitle: sectionGameListing.gameVersion.game.title,
			isPreviousRevision: Boolean(sectionGameListing.revisionOf),
			id: sectionGameListing.id!,
			publisherVersion: sectionGameListing.gameVersion.publisherVersion,
			supportedUntil: sectionGameListing.gameVersion.supportedUntil ?? undefined,
		};
	}

}

export class InstructorSectionListItemResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: InstructorInstitutionResponseDto })
	institution!: InstructorInstitutionResponseDto;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty()
	language!: string;

	@ApiProperty({ type: [InstructorCourseResponseDto] })
	courseList!: InstructorCourseResponseDto[];

	@ApiProperty({ type: [InstructorSectionGameListingSummaryResponseDto] })
	sectionGameListingList!: InstructorSectionGameListingSummaryResponseDto[];

	static fromEntity(
		section: Section,
		sectionGameListingList: SectionGameListing[] = [],
		countByListingId?: Map<string, InstructorListingCounts>,
	): InstructorSectionListItemResponseDto {
		return {
			code: section.code,
			courseList: section.courseList.getItems().map(InstructorCourseResponseDto.fromEntity),
			id: section.id!,
			institution: InstructorInstitutionResponseDto.fromEntity(section.institution),
			language: section.language,
			name: section.name,
			slug: section.slug,
			sectionGameListingList: sectionGameListingList.map((listing) => InstructorSectionGameListingSummaryResponseDto.fromEntity(listing, countByListingId?.get(listing.id!))),
		};
	}

}

export class InstructorSectionListResponseDto extends PortalListResponseDto {

	@ApiProperty({ type: [InstructorSectionListItemResponseDto] })
	sectionList!: InstructorSectionListItemResponseDto[];

	static fromQueryResult(result: GetInstructorSectionListResult): InstructorSectionListResponseDto {
		return {
			totalItemCount: result.totalItemCount,
			sectionList: result.sectionList.map((section) => InstructorSectionListItemResponseDto.fromEntity(
				section,
				result.sectionGameListingList.filter((listing) => listing.section.id === section.id),
				result.countByListingId,
			)),
		};
	}

}

class InstructorStudentResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	email!: string;

	@ApiProperty({ required: false })
	firstName?: string;

	@ApiProperty({ required: false })
	lastName?: string;

	@ApiProperty({ enum: ['active', 'upcoming', 'expired'] })
	licenseStatus!: 'active' | 'upcoming' | 'expired';

	@ApiProperty({ format: 'date-time' })
	startAt!: Date;

	@ApiProperty({ format: 'date-time' })
	endAt!: Date;

	@ApiPropertyOptional({ type: InstructorProgressResponseDto })
	progress?: InstructorProgressResponseDto;

	@ApiPropertyOptional({ type: InstructorGradeResultResponseDto })
	gradeResult?: InstructorGradeResultResponseDto;

	@ApiProperty({ enum: ['unassigned', 'live', 'pending', 'final', 'needs_review'] })
	gradeCalculationState!: GradeCalculationState;

	static fromEntity(
		license: GameLicense,
		referenceDate: Date,
		progressSnapshot?: GameProgressSnapshot,
		gradeResult?: EffectiveGradeResult,
		gradingRule?: SectionGameGradingRule,
	): InstructorStudentResponseDto {
		const calculationState = gradeCalculationState(license, gradingRule, gradeResult, referenceDate);
		const licenseStatus = license.isActive(referenceDate)
			? 'active'
			: license.startAt > referenceDate ? 'upcoming' : 'expired';

		return {
			email: license.user.email,
			endAt: license.endAt,
			firstName: license.user.firstName,
			id: license.user.id!,
			lastName: license.user.lastName,
			licenseStatus,
			progress: progressSnapshot ? {
				...progressSnapshot.content,
				schemaVersion: progressSnapshot.schemaVersion,
				updatedAt: progressSnapshot.updatedAt!,
			} : undefined,
			gradeCalculationState: calculationState,
			gradeResult: gradeResult ? {
				content: gradeResult.content,
				isFinal: calculationState === 'final',
				ruleRevision: gradeResult.ruleRevision,
				createdAt: gradeResult.createdAt!,
			} : undefined,
			startAt: license.startAt,
		};
	}

}

class InstructorSectionGameListingResponseDto extends InstructorSectionGameListingSummaryResponseDto {

	@ApiProperty()
	canCreateInvite!: boolean;

	@ApiProperty()
	isGradeCalculationPending!: boolean;

	@ApiProperty({ type: [InstructorStudentResponseDto] })
	studentList!: InstructorStudentResponseDto[];

	@ApiProperty()
	totalStudentCount!: number;

	@ApiPropertyOptional({ type: InstructorSectionGameGradingRuleResponseDto })
	gradingRule?: InstructorSectionGameGradingRuleResponseDto;

	@ApiPropertyOptional({ type: InstructorProgressStructureResponseDto })
	progressStructure?: GameProgressStructure;

	static fromQueryResult(
		sectionGameListing: SectionGameListing,
		licenseList: GameLicense[],
		progressSnapshotByLicenseId: Map<string, GameProgressSnapshot>,
		gradingRule: SectionGameGradingRule | undefined,
		gradeResultByLicenseId: Map<string, EffectiveGradeResult>,
		referenceDate: Date,
		totalStudentCount: number,
		includeProgressDetails: boolean,
		counts?: InstructorListingCounts,
	): InstructorSectionGameListingResponseDto {
		return {
			...InstructorSectionGameListingSummaryResponseDto.fromEntity(sectionGameListing, counts),
			hasGradingRule: !!gradingRule,
			canCreateInvite: sectionGameListing.designatedPayor === SectionGameListingDesignatedPayor.INSTITUTION
				&& getSectionListingAvailability(sectionGameListing, referenceDate).state === 'live',
			isGradingFinalized: !!sectionGameListing.gradesFrozenAt,
			isGradeCalculationPending: !!gradingRule && sectionGameListing.isExpired(referenceDate) && !sectionGameListing.gradesFrozenAt,
			gradingRule: gradingRule ? InstructorSectionGameGradingRuleResponseDto.fromEntity(gradingRule) : undefined,
			id: sectionGameListing.id!,
			progressStructure: gradingRule
				? resolveGradingStructure(gradingRule, sectionGameListing.gameVersion) ?? sectionGameListing.gameVersion.progressStructure
				: sectionGameListing.gameVersion.progressStructure,
			publisherVersion: sectionGameListing.gameVersion.publisherVersion,
			supportedUntil: sectionGameListing.gameVersion.supportedUntil ?? undefined,
			totalStudentCount,
			studentList: licenseList.map((license) => {
				const student = InstructorStudentResponseDto.fromEntity(
					license, referenceDate, progressSnapshotByLicenseId.get(license.id!), gradeResultByLicenseId.get(license.id!), gradingRule,
				);
				if (!includeProgressDetails && student.progress) {
					student.progress = {
						schemaVersion: student.progress.schemaVersion,
						state: progressSnapshotByLicenseId.get(license.id!)?.progressState,
						updatedAt: student.progress.updatedAt,
						summary: {
							completionPercent: progressSnapshotByLicenseId.get(license.id!)?.displayCompletion ?? student.progress.summary?.completionPercent,
							completed: student.progress.summary?.completed,
						},
					};
				}
				if (!includeProgressDetails && student.gradeResult) {
					student.gradeResult.content = { ...student.gradeResult.content, sectionResultList: [] };
				}
				return student;
			}),
		};
	}

}

export class InstructorSectionRosterQueryDto {

	@ApiPropertyOptional({ enum: ['student', 'progress', 'lastReport'] })
	@IsOptional()
	@IsIn(['student', 'progress', 'lastReport'])
	sortBy?: 'student' | 'progress' | 'lastReport';

	@ApiPropertyOptional({ enum: ['asc', 'desc'] })
	@IsOptional()
	@IsIn(['asc', 'desc'])
	sortDirection?: 'asc' | 'desc';

	@IsOptional()
	@IsUUID()
	listingId?: string;

	@IsOptional()
	@IsUUID()
	studentId?: string;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	@Max(1_000_000)
	offset?: number;

	@IsOptional()
	@IsString()
	@MaxLength(200)
	search?: string;

	@IsOptional()
	@IsIn(['all', 'unreported', 'incomplete', 'complete', 'unknown', 'incompatible'])
	progress?: string;

}

export class InstructorSectionResponseDto {

	@ApiProperty({ type: InstructorSectionListItemResponseDto })
	section!: InstructorSectionListItemResponseDto;

	@ApiProperty({ type: [InstructorSectionGameListingResponseDto] })
	sectionGameListingList!: InstructorSectionGameListingResponseDto[];

	static fromQueryResult(result: GetInstructorSectionResult): InstructorSectionResponseDto {
		const referenceDate = result.referenceDate ?? new Date();
		const licenseListByListingId = new Map<string, GameLicense[]>();
		for (const license of result.gameLicenseList) {
			const listingId = license.sectionGameListing?.id;
			if (!listingId) continue;
			const licenseList = licenseListByListingId.get(listingId) ?? [];
			licenseList.push(license);
			licenseListByListingId.set(listingId, licenseList);
		}
		const progressSnapshotByLicenseId = new Map(result.progressSnapshotList.map(item => [item.gameLicense.id!, item]));
		const ruleByListingId = new Map(result.gradingRuleList.map(rule => [rule.sectionGameListing.id!, rule]));
		const gradeResultByLicenseId = new Map(result.gradeResultList.map(grade => [grade.gameLicense.id!, grade]));

		return {
			section: InstructorSectionListItemResponseDto.fromEntity(result.section),
			sectionGameListingList: result.sectionGameListingList.map((listing) =>
				InstructorSectionGameListingResponseDto.fromQueryResult(
					listing,
					licenseListByListingId.get(listing.id!) ?? [],
					progressSnapshotByLicenseId,
					ruleByListingId.get(listing.id!),
					gradeResultByLicenseId,
					referenceDate,
					result.rosterCountByListingId.get(listing.id!) ?? 0,
					result.includeProgressDetails,
					result.countByListingId?.get(listing.id!),
				),
			),
		};
	}

}

export class InstructorSectionInviteResponseDto {

	@ApiProperty()
	code!: string;

	@ApiProperty({ format: 'date-time', type: String })
	expiresAt!: Date;

}
