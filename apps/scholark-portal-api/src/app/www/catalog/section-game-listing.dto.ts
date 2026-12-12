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
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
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

class SectionGameListingSectionResponseDto {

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

	static fromEntity(sectionGameListing: SectionGameListing): SectionGameListingResponseDto {
		return {
			section: {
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

	static fromEntity(sectionGameListing: SectionGameListing): GetSectionGameListingResponseDto {
		return { sectionGameListing: SectionGameListingResponseDto.fromEntity(sectionGameListing) };
	}

}

export class GetSectionGameListingListResponseDto {

	@ApiProperty({ type: [SectionGameListingResponseDto] })
	sectionGameListingList!: SectionGameListingResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: GetCatalogSectionGameListingListQueryResult): GetSectionGameListingListResponseDto {
		return {
			sectionGameListingList: result.sectionGameListingList.map(SectionGameListingResponseDto.fromEntity),
			totalItemCount: result.totalItemCount,
		};
	}

}