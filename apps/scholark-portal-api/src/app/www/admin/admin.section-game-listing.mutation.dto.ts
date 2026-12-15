import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	IsDateString,
	IsEnum,
	IsInt,
	IsOptional,
	IsUUID,
	Min,
	ValidateNested,
} from 'class-validator';

import { SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
import { AdminGameListingPriceRequestDto } from './admin.game-listing.mutation.dto';

export class CreateAdminSectionGameListingRequestDto {

	@ApiProperty({ format: 'uuid' })
	@IsUUID()
	sectionId!: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	courseId?: string;

	@ApiProperty({ format: 'uuid' })
	@IsUUID()
	gameVersionId!: string;

	@ApiProperty({ enum: SectionGameListingDesignatedPayor })
	@IsEnum(SectionGameListingDesignatedPayor)
	designatedPayor!: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	price?: AdminGameListingPriceRequestDto;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	includedLicensePrice?: AdminGameListingPriceRequestDto;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	additionalLicensePrice?: AdminGameListingPriceRequestDto;

	@ApiPropertyOptional({ minimum: 0 })
	@IsOptional()
	@IsInt()
	@Min(0)
	includedLicenseQuantity?: number;

	@ApiPropertyOptional({ minimum: 1 })
	@IsOptional()
	@IsInt()
	@Min(1)
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	licenseEndAt?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	customizationId?: string;

	@ApiProperty({ format: 'date-time' })
	@IsDateString()
	startAt!: string;

	@ApiProperty({ format: 'date-time' })
	@IsDateString()
	endAt!: string;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	publishedAt?: string;

}

export class UpdateAdminSectionGameListingRequestDto {

	@ApiPropertyOptional({ minimum: 0 })
	@IsOptional()
	@IsInt()
	@Min(0)
	expectedRevision?: number;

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
	gameVersionId?: string;

	@ApiPropertyOptional({ enum: SectionGameListingDesignatedPayor })
	@IsOptional()
	@IsEnum(SectionGameListingDesignatedPayor)
	designatedPayor?: SectionGameListingDesignatedPayor;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto, nullable: true })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	price?: AdminGameListingPriceRequestDto | null;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto, nullable: true })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	includedLicensePrice?: AdminGameListingPriceRequestDto | null;

	@ApiPropertyOptional({ type: AdminGameListingPriceRequestDto, nullable: true })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameListingPriceRequestDto)
	additionalLicensePrice?: AdminGameListingPriceRequestDto | null;

	@ApiPropertyOptional({ minimum: 0, nullable: true })
	@IsOptional()
	@IsInt()
	@Min(0)
	includedLicenseQuantity?: number | null;

	@ApiPropertyOptional({ minimum: 1, nullable: true })
	@IsOptional()
	@IsInt()
	@Min(1)
	licenseDurationDays?: number | null;

	@ApiPropertyOptional({ format: 'date-time', nullable: true })
	@IsOptional()
	@IsDateString()
	licenseEndAt?: string | null;

	@ApiPropertyOptional({ format: 'uuid', nullable: true })
	@IsOptional()
	@IsUUID()
	customizationId?: string | null;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	startAt?: string;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	endAt?: string;

	@ApiPropertyOptional({ format: 'date-time', nullable: true })
	@IsOptional()
	@IsDateString()
	publishedAt?: string | null;

}