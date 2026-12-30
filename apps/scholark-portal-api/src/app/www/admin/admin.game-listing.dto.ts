import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEnum,
	IsIn,
	IsOptional
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import { type AdminListingState, adminListingStates } from '../../core/feature/admin/query/admin.listing.state';
import {
	type AdminSectionGameAvailability,
	adminSectionGameAvailabilityStates,
	getAdminListingAvailability
} from '../../core/feature/admin/query/admin.section.game.availability';
import type { GetAdminGameListingListQueryData } from '../../core/feature/admin/query/get.admin.game.listing.query';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
import { PublicGameListing } from '../../core/feature/game/model/public.game.listing.entity';
import { MoneyDto } from '../catalog/game.dto';

enum AdminGameListingTypeFilter {
	PUBLIC = 'public',
	SECTION = 'section',
}

import { type AdminSort, DirectorySort } from './admin.directory.sort.dto';

export class GetAdminGameListingListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('gameListing')
	sort?: AdminSort<'gameListing'>;

	@ApiProperty({ enum: AdminGameListingTypeFilter })
	@IsEnum(AdminGameListingTypeFilter)
	type!: AdminGameListingTypeFilter;

	@ApiPropertyOptional({ enum: adminListingStates })
	@IsOptional()
	@IsIn(adminListingStates)
	state?: AdminListingState;

	@ApiPropertyOptional({ enum: ['1'] })
	@IsOptional()
	@IsIn(['1'])
	openWindow?: '1';

	@ApiPropertyOptional({ enum: adminSectionGameAvailabilityStates })
	@IsOptional()
	@IsIn(adminSectionGameAvailabilityStates)
	availability?: AdminSectionGameAvailability;

	get adminFilterBy(): GetAdminGameListingListQueryData['filterBy'] {
		return { q: this.q, state: this.state, type: this.type, availability: this.availability, openWindow: this.openWindow === '1' };
	}

}

class AdminGameListingGameResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	title!: string;

	@ApiProperty()
	slug!: string;

}

class AdminGameListingPublisherResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

class AdminGameListingVersionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	publisherVersion!: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

}

class AdminGameListingPriceGroupResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: MoneyDto })
	price!: MoneyDto;

	@ApiProperty({ type: [String] })
	languageList!: string[];

}

export class AdminGameListingListItemResponseDto {

	@ApiProperty({ type: Object })
	availability!: ReturnType<typeof getAdminListingAvailability>;

	@ApiProperty({ enum: ['public', 'section'] })
	listingType!: 'public' | 'section';

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiPropertyOptional({ type: MoneyDto })
	price?: MoneyDto;

	@ApiProperty({ type: AdminGameListingGameResponseDto })
	game!: AdminGameListingGameResponseDto;

	@ApiProperty({ type: AdminGameListingPublisherResponseDto })
	publisher!: AdminGameListingPublisherResponseDto;

	@ApiProperty({ type: AdminGameListingVersionResponseDto })
	gameVersion!: AdminGameListingVersionResponseDto;

	@ApiPropertyOptional({ type: [AdminGameListingPriceGroupResponseDto] })
	priceGroupList?: AdminGameListingPriceGroupResponseDto[];

	@ApiPropertyOptional()
	language?: string;

	@ApiPropertyOptional()
	courseType?: string;

	@ApiPropertyOptional()
	available?: boolean;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	publishedAt?: Date;

	@ApiPropertyOptional({ enum: SectionGameListingDesignatedPayor, enumName: 'SectionGameListingDesignatedPayor' })
	designatedPayor?: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ minimum: 0 })
	includedLicenseQuantity?: number;

	@ApiPropertyOptional({ minimum: 1 })
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

	@ApiPropertyOptional({ type: Object })
	section?: { id: string; name: string; slug: string; institutionName: string };

	@ApiPropertyOptional({ format: 'date-time', type: String })
	startAt?: Date;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	endAt?: Date;

	static fromEntity(listing: PublicGameListing | SectionGameListing): AdminGameListingListItemResponseDto {
		const version = listing.gameVersion;
		const game = version.game;
		const base = {
			availability: getAdminListingAvailability(listing),
			game: { id: game.id!, slug: game.slug, title: game.title },
			gameVersion: { id: version.id!, publisherVersion: version.publisherVersion, supportedUntil: version.supportedUntil ?? undefined },
			id: listing.id!,
			publisher: { id: game.publisher.id!, name: game.publisher.name, slug: game.publisher.slug },
		};

		if (listing instanceof PublicGameListing) {
			return {
				...base,
				available: listing.isAvailable,
				endAt: listing.endAt,
				listingType: 'public',
				priceGroupList: listing.priceGroupList.getItems().map((priceGroup) => ({
					id: priceGroup.id!,
					languageList: priceGroup.languageList.getItems().map((language) => language.language),
					price: priceGroup.price,
				})),
				publishedAt: listing.publishedAt ?? undefined,
				startAt: listing.startAt,
			};
		}

		return {
			...base,
			courseType: listing.courseType,
			section: {
				id: listing.section.id!,
				institutionName: listing.section.institution.name,
				name: listing.section.name,
				slug: listing.section.slug,
			},
			designatedPayor: listing.designatedPayor,
			endAt: listing.endAt,
			includedLicenseQuantity: listing.includedLicenseQuantity ?? undefined,
			language: listing.language,
			licenseDurationDays: listing.licenseDurationDays ?? undefined,
			licenseEndAt: listing.licenseEndAt ?? undefined,
			listingType: 'section',
			price: listing.price ?? undefined,
			publishedAt: listing.publishedAt,
			startAt: listing.startAt,
		};
	}

}

export class GetAdminGameListingListResponseDto {

	@ApiProperty({ type: [AdminGameListingListItemResponseDto] })
	listingList!: AdminGameListingListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: {
		listingList: (PublicGameListing | SectionGameListing)[];
		totalItemCount: number;
	}): GetAdminGameListingListResponseDto {
		return {
			listingList: result.listingList.map(AdminGameListingListItemResponseDto.fromEntity),
			totalItemCount: result.totalItemCount,
		};
	}

}