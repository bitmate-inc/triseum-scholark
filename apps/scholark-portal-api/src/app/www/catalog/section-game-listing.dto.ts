import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsNotEmpty,
	IsOptional,
	IsString,
	IsUUID,
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import {
	GetCatalogSectionGameListingListFilterByDto,
	GetCatalogSectionGameListingListQueryResult,
} from '../../core/feature/catalog/query/get.catalog.section-game-listing.query';
import type { SectionGameGradingRule } from '../../core/feature/education/model/section.game.grading.rule.entity';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
import type { GameProgressStructure } from '../../core/feature/game/model/game.progress.structure';
import { GameResponseDto, MoneyDto } from './game.dto';
import { InstitutionResponseDto } from './institution.dto';

export class GetSectionGameListingListQueryDto extends GetListRequestQueryParamsDto {

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	sectionId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	gameId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	taxonomyTermId?: string;

	override get filterBy(): GetCatalogSectionGameListingListFilterByDto {
		return GetCatalogSectionGameListingListFilterByDto.create({
			...super.filterBy,
			sectionId: this.sectionId,
			gameId: this.gameId,
			institutionId: this.institutionId,
			taxonomyTermId: this.taxonomyTermId,
		});
	}

}

export class RedeemAcquisitionCodeRequestDto {

	@ApiProperty()
	@IsString()
	@IsNotEmpty()
	code!: string;

}

export class RedeemAcquisitionCodeResponseDto {

	@ApiProperty({ format: 'uuid' })
	licenseId!: string;

	@ApiPropertyOptional({ minimum: 1 })
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

}

class AssignmentLevelResponseDto {

	@ApiProperty()
	sectionIndex!: string;

	@ApiProperty()
	label!: string;

	@ApiPropertyOptional()
	points?: number;

}

class AssignmentRangeResponseDto {

	@ApiProperty()
	minimum!: number;

	@ApiProperty()
	maximum!: number;

	@ApiProperty()
	value!: string;

}

export class AssignmentRequirementsResponseDto {

	@ApiProperty()
	method!: string;

	@ApiProperty()
	scoreMaximum!: number;

	@ApiPropertyOptional()
	completionThresholdPercent?: number;

	@ApiProperty({ type: [AssignmentLevelResponseDto] })
	levelList!: AssignmentLevelResponseDto[];

	@ApiPropertyOptional({ type: [AssignmentRangeResponseDto] })
	passFailRanges?: AssignmentRangeResponseDto[];

	@ApiPropertyOptional({ type: [AssignmentRangeResponseDto] })
	letterGradeRanges?: AssignmentRangeResponseDto[];

	static fromRule(rule: SectionGameGradingRule | undefined, structure: GameProgressStructure | undefined): AssignmentRequirementsResponseDto | undefined {
		if (!rule) return undefined;
		const config = rule.config;
		return {
			method: config.method,
			scoreMaximum: config.scoreMaximum,
			completionThresholdPercent: config.completionThresholdPercent,
			passFailRanges: config.passFailRanges,
			letterGradeRanges: config.letterGradeRanges,
			levelList: config.sectionIndexList.map((sectionIndex) => ({
				sectionIndex,
				label: structure?.sectionList.find((level) => level.sectionIndex === sectionIndex)?.label ?? sectionIndex,
				points: config.levelPoints?.[sectionIndex],
			})),
		};
	}

}

class SectionGameListingSectionResponseDto {

	@ApiProperty({ type: [String] })
	courseNameList!: string[];

	@ApiProperty({ type: [String] })
	instructorNameList!: string[];

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty({ type: InstitutionResponseDto })
	institution!: InstitutionResponseDto;

}

export class SectionGameListingResponseDto {

	@ApiPropertyOptional({ type: AssignmentRequirementsResponseDto })
	requirements?: AssignmentRequirementsResponseDto;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: SectionGameListingSectionResponseDto })
	section!: SectionGameListingSectionResponseDto;

	@ApiProperty({ type: GameResponseDto })
	game!: GameResponseDto;

	@ApiProperty({ enum: SectionGameListingDesignatedPayor, enumName: 'SectionGameListingDesignatedPayor' })
	designatedPayor!: SectionGameListingDesignatedPayor;

	@ApiProperty({ format: 'uuid' })
	gameVersionId!: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	@ApiPropertyOptional({ type: MoneyDto })
	price?: MoneyDto;

	@ApiPropertyOptional({ minimum: 0 })
	includedLicenseQuantity?: number;

	@ApiPropertyOptional({ format: 'uuid' })
	customizationId?: string;

	@ApiProperty()
	language!: string;

	@ApiProperty()
	courseType!: string;

	@ApiProperty({ format: 'date-time', type: String })
	startAt!: Date;

	@ApiProperty({ format: 'date-time', type: String })
	endAt!: Date;

	@ApiPropertyOptional({ minimum: 1 })
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

	@ApiProperty({ format: 'date-time', type: String })
	createdAt!: Date;

	@ApiProperty({ format: 'date-time', type: String })
	updatedAt!: Date;

	static fromEntity(sectionGameListing: SectionGameListing, gradingRule?: SectionGameGradingRule): SectionGameListingResponseDto {
		return {
			requirements: AssignmentRequirementsResponseDto.fromRule(gradingRule, sectionGameListing.gameVersion.progressStructure),
			section: {
				courseNameList: sectionGameListing.section.courseList.getItems().map(({ name }) => name),
				instructorNameList: sectionGameListing.section.instructorList.getItems().map(({ name }) => name),
				id: sectionGameListing.section.id!,
				institution: InstitutionResponseDto.fromEntity(sectionGameListing.section.institution),
				name: sectionGameListing.section.name,
				slug: sectionGameListing.section.slug,
			},
			createdAt: sectionGameListing.createdAt!,
			customizationId: sectionGameListing.customization?.id,
			game: GameResponseDto.fromEntity(sectionGameListing.gameVersion.game),
			designatedPayor: sectionGameListing.designatedPayor,
			gameVersionId: sectionGameListing.gameVersion.id!,
			supportedUntil: sectionGameListing.gameVersion.supportedUntil ?? undefined,
			id: sectionGameListing.id!,
			endAt: sectionGameListing.endAt,
			includedLicenseQuantity: sectionGameListing.includedLicenseQuantity ?? undefined,
			licenseDurationDays: sectionGameListing.licenseDurationDays ?? undefined,
			licenseEndAt: sectionGameListing.licenseEndAt ?? undefined,
			language: sectionGameListing.language,
			courseType: sectionGameListing.courseType,
			price: sectionGameListing.price ?? undefined,
			startAt: sectionGameListing.startAt,
			updatedAt: sectionGameListing.updatedAt!,
		};
	}

}

export class GetSectionGameListingResponseDto {

	@ApiProperty({ type: SectionGameListingResponseDto })
	sectionGameListing!: SectionGameListingResponseDto;

	static fromEntity(sectionGameListing: SectionGameListing, gradingRule?: SectionGameGradingRule): GetSectionGameListingResponseDto {
		return { sectionGameListing: SectionGameListingResponseDto.fromEntity(sectionGameListing, gradingRule) };
	}

}

export class GetSectionGameListingListResponseDto {

	@ApiProperty({ type: [SectionGameListingResponseDto] })
	sectionGameListingList!: SectionGameListingResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: GetCatalogSectionGameListingListQueryResult): GetSectionGameListingListResponseDto {
		return {
			sectionGameListingList: result.sectionGameListingList.map((listing) => SectionGameListingResponseDto.fromEntity(listing, result.gradingRuleByListingId.get(listing.id!))),
			totalItemCount: result.totalItemCount,
		};
	}

}