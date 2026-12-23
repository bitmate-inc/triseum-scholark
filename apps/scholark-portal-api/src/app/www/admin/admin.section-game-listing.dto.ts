import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEnum,
	IsIn,
	IsOptional,
	IsUUID
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import { type AdminListingState, adminListingStates } from '../../core/feature/admin/query/admin.listing.state';
import {
	type AdminSectionGameAvailability,
	adminSectionGameAvailabilityStates,
	getAdminListingAvailability
} from '../../core/feature/admin/query/admin.section.game.availability';
import {
	type AdminSectionGameSort,
	adminSectionGameSorts,
	type GetAdminSectionGameListingListQueryData,
} from '../../core/feature/admin/query/get.admin.section.game.listing.query';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
import type { User } from '../../core/feature/user/model/user.entity';
import { MoneyDto } from '../catalog/game.dto';

export class GetAdminSectionGameListingListQueryDto extends GetListRequestQueryParamsDto {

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
	courseId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	gameId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	gameVersionId?: string;

	@ApiPropertyOptional({ enum: SectionGameListingDesignatedPayor })
	@IsOptional()
	@IsEnum(SectionGameListingDesignatedPayor)
	designatedPayor?: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ enum: adminSectionGameAvailabilityStates })
	@IsOptional()
	@IsIn(adminSectionGameAvailabilityStates)
	availability?: AdminSectionGameAvailability;

	@ApiPropertyOptional({ enum: ['complete', 'missing'] })
	@IsOptional()
	@IsIn(['complete', 'missing'])
	pricing?: 'complete' | 'missing';

	@ApiPropertyOptional({ enum: adminListingStates })
	@IsOptional()
	@IsIn(adminListingStates)
	state?: AdminListingState;

	@ApiPropertyOptional({ enum: adminSectionGameSorts })
	@IsOptional()
	@IsIn(adminSectionGameSorts)
	sort?: AdminSectionGameSort;

	@ApiPropertyOptional({ enum: ['1'] })
	@IsOptional()
	@IsIn(['1'])
	openWindow?: '1';

	get adminFilterBy(): GetAdminSectionGameListingListQueryData['filterBy'] {
		return {
			sectionId: this.sectionId,
			courseId: this.courseId,
			gameId: this.gameId,
			gameVersionId: this.gameVersionId,
			designatedPayor: this.designatedPayor,
			availability: this.availability,
			pricing: this.pricing,
			institutionId: this.institutionId,
			q: this.q,
			state: this.state,
			openWindow: this.openWindow === '1',
		};
	}

}

class AdminSectionGameListingInstitutionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

class AdminSectionGameListingPublisherResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

export class AdminSectionGameListingResponseDto {

	@ApiProperty({ type: Object })
	availability!: ReturnType<typeof getAdminListingAvailability>;

	@ApiProperty()
	editRevision!: number;

	@ApiPropertyOptional({ format: 'uuid' })
	revisionOf?: string;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: () => AdminSectionGameListingInstitutionResponseDto })
	institution!: AdminSectionGameListingInstitutionResponseDto;

	@ApiProperty({ format: 'uuid' })
	sectionId!: string;

	@ApiProperty()
	sectionName!: string;

	@ApiProperty()
	sectionSlug!: string;

	@ApiProperty({ format: 'uuid' })
	gameId!: string;

	@ApiProperty()
	gameTitle!: string;

	@ApiProperty()
	gameSlug!: string;

	@ApiProperty({ type: () => AdminSectionGameListingPublisherResponseDto })
	publisher!: AdminSectionGameListingPublisherResponseDto;

	@ApiProperty({ format: 'uuid' })
	gameVersionId!: string;

	@ApiProperty()
	publisherVersion!: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	@ApiProperty({ enum: SectionGameListingDesignatedPayor, enumName: 'SectionGameListingDesignatedPayor' })
	designatedPayor!: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ type: MoneyDto })
	price?: MoneyDto;

	@ApiPropertyOptional({ type: MoneyDto })
	includedLicensePrice?: MoneyDto;

	@ApiPropertyOptional({ type: MoneyDto })
	additionalLicensePrice?: MoneyDto;

	@ApiPropertyOptional({ minimum: 0 })
	includedLicenseQuantity?: number;

	@ApiPropertyOptional({ format: 'uuid' })
	customizationId?: string;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	customizationCreatedAt?: Date;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	customizationPublishedAt?: Date;

	@ApiPropertyOptional({ minimum: 1 })
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

	@ApiProperty()
	language!: string;

	@ApiProperty()
	courseType!: string;

	@ApiPropertyOptional({ format: 'uuid' })
	courseId?: string;

	@ApiProperty({ format: 'date-time', type: String })
	startAt!: Date;

	@ApiProperty({ format: 'date-time', type: String })
	endAt!: Date;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	publishedAt?: Date;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	gamePublishedAt?: Date;

	static fromEntity(sectionGameListing: SectionGameListing): AdminSectionGameListingResponseDto {
		const game = sectionGameListing.gameVersion.game;
		return {
			editRevision: sectionGameListing.editRevision,
			availability: getAdminListingAvailability(sectionGameListing),
			revisionOf: sectionGameListing.revisionOf,
			sectionId: sectionGameListing.section.id!,
			sectionName: sectionGameListing.section.name,
			sectionSlug: sectionGameListing.section.slug,
			designatedPayor: sectionGameListing.designatedPayor,
			endAt: sectionGameListing.endAt,
			gameId: game.id!,
			gamePublishedAt: game.publishedAt,
			gameSlug: game.slug,
			gameTitle: game.title,
			gameVersionId: sectionGameListing.gameVersion.id!,
			id: sectionGameListing.id!,
			institution: {
				id: sectionGameListing.section.institution.id!,
				name: sectionGameListing.section.institution.name,
				slug: sectionGameListing.section.institution.slug,
			},
			language: sectionGameListing.language,
			includedLicenseQuantity: sectionGameListing.includedLicenseQuantity ?? undefined,
			includedLicensePrice: sectionGameListing.includedLicensePrice ?? undefined,
			additionalLicensePrice: sectionGameListing.additionalLicensePrice ?? undefined,
			licenseDurationDays: sectionGameListing.licenseDurationDays ?? undefined,
			licenseEndAt: sectionGameListing.licenseEndAt ?? undefined,
			courseType: sectionGameListing.courseType,
			courseId: sectionGameListing.course?.id,
			price: sectionGameListing.price ?? undefined,
			customizationId: sectionGameListing.customization?.id,
			customizationCreatedAt: sectionGameListing.customization?.createdAt,
			customizationPublishedAt: sectionGameListing.customization?.publishedAt,
			publisher: {
				id: game.publisher.id!,
				name: game.publisher.name,
				slug: game.publisher.slug,
			},
			publishedAt: sectionGameListing.publishedAt,
			publisherVersion: sectionGameListing.gameVersion.publisherVersion,
			supportedUntil: sectionGameListing.gameVersion.supportedUntil ?? undefined,
			startAt: sectionGameListing.startAt,
		};
	}

}

export class GetAdminSectionGameListingListResponseDto {

	@ApiProperty({ type: [AdminSectionGameListingResponseDto] })
	sectionGameListingList!: AdminSectionGameListingResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: { sectionGameListingList: SectionGameListing[]; totalItemCount: number }): GetAdminSectionGameListingListResponseDto {
		return {
			sectionGameListingList: result.sectionGameListingList.map(AdminSectionGameListingResponseDto.fromEntity),
			totalItemCount: result.totalItemCount,
		};
	}

}

export class GetAdminSectionGameListingResponseDto {

	@ApiProperty({ type: AdminSectionGameListingResponseDto })
	sectionGameListing!: AdminSectionGameListingResponseDto;

	static fromEntity(sectionGameListing: SectionGameListing): GetAdminSectionGameListingResponseDto {
		return { sectionGameListing: AdminSectionGameListingResponseDto.fromEntity(sectionGameListing) };
	}

}
export class AdminSectionGameListingUserResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	email!: string;

	@ApiPropertyOptional()
	firstName?: string;

	@ApiPropertyOptional()
	lastName?: string;

	static fromUser({ id, email, firstName, lastName }: Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>): AdminSectionGameListingUserResponseDto {
		return { id: id!, email, firstName, lastName };
	}

}

export class AdminSectionRosterResponseDto {

	@ApiProperty({ type: [AdminSectionGameListingUserResponseDto] })
	userList!: AdminSectionGameListingUserResponseDto[];

}

class AdminSectionGameListingLicenseResponseDto extends AdminSectionGameListingUserResponseDto {

	@ApiProperty({ format: 'uuid' })
	licenseId!: string;

	@ApiProperty({ format: 'date-time' })
	licenseStartAt!: Date;

	@ApiProperty({ format: 'date-time' })
	licenseEndAt!: Date;

}

class AdminSectionGameListingCodeResponseDto {

	@ApiProperty()
	id!: string;

	@ApiPropertyOptional()
	code?: string;

	@ApiProperty()
	codeSuffix!: string;

	@ApiPropertyOptional()
	isEmailInvitation?: boolean;

	@ApiProperty({ format: 'date-time' })
	expiresAt!: Date;

	@ApiPropertyOptional({ format: 'date-time' })
	revokedAt?: Date;

	@ApiProperty()
	usedCount!: number;

}

export class GetAdminSectionGameListingDetailResponseDto extends GetAdminSectionGameListingResponseDto {

	@ApiProperty({ type: [AdminSectionGameListingLicenseResponseDto] })
	userList!: AdminSectionGameListingLicenseResponseDto[];

	@ApiProperty({ type: [AdminSectionGameListingCodeResponseDto] })
	acquisitionCodeList!: AdminSectionGameListingCodeResponseDto[];

}
