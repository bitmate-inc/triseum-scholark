import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	ArrayMinSize,
	IsArray,
	IsBoolean,
	IsDateString,
	IsDefined,
	IsEnum,
	IsInt,
	IsNotEmpty,
	IsOptional,
	IsString,
	IsUUID,
	Min,
	ValidateIf,
	ValidateNested,
} from 'class-validator';

import { Currency } from '../../core/shared/commerce/model/currency';

export class AdminGameListingPriceRequestDto {

	@ApiProperty({ minimum: 0 })
	@IsInt()
	@Min(0)
	minorUnitAmount!: number;

	@ApiProperty({ enum: Currency })
	@IsEnum(Currency)
	currency!: Currency;

}

export class AdminStudentGameListingPriceRequestDto extends AdminGameListingPriceRequestDto {

	@ApiProperty({ minimum: 1 })
	@IsInt()
	@Min(1)
	declare minorUnitAmount: number;

}

export class AdminGameListingPriceGroupRequestDto {

	@ApiProperty({ type: [String], minItems: 1 })
	@IsArray()
	@ArrayMinSize(1)
	@IsString({ each: true })
	@IsNotEmpty({ each: true })
	languageList!: string[];

	@ApiProperty({ type: AdminStudentGameListingPriceRequestDto })
	@IsDefined()
	@ValidateNested()
	@Type(() => AdminStudentGameListingPriceRequestDto)
	price!: AdminStudentGameListingPriceRequestDto;

}

export class CreateAdminPublicGameListingRequestDto {

	@ApiProperty({ format: 'uuid' })
	@IsUUID()
	gameVersionId!: string;

	@ApiProperty({ type: [AdminGameListingPriceGroupRequestDto], minItems: 1 })
	@IsArray()
	@ArrayMinSize(1)
	@ValidateNested({ each: true })
	@Type(() => AdminGameListingPriceGroupRequestDto)
	priceGroupList!: AdminGameListingPriceGroupRequestDto[];

	@ApiProperty()
	@IsBoolean()
	available!: boolean;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	startAt?: string;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	endAt?: string;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	publishedAt?: string;

}

export class UpdateAdminPublicGameListingRequestDto {

	@ApiPropertyOptional({ minimum: 0 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsInt()
	@Min(0)
	expectedRevision?: number;

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsUUID()
	gameVersionId?: string;

	@ApiPropertyOptional({ type: [AdminGameListingPriceGroupRequestDto], minItems: 1 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayMinSize(1)
	@ValidateNested({ each: true })
	@Type(() => AdminGameListingPriceGroupRequestDto)
	priceGroupList?: AdminGameListingPriceGroupRequestDto[];

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsBoolean()
	available?: boolean;

	@ApiPropertyOptional({ format: 'date-time' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsDateString()
	startAt?: string;

	@ApiPropertyOptional({ format: 'date-time', nullable: true })
	@IsOptional()
	@IsDateString()
	endAt?: string | null;

	@ApiPropertyOptional({ format: 'date-time', nullable: true })
	@IsOptional()
	@IsDateString()
	publishedAt?: string | null;

}