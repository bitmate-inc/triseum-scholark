import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	ArrayMinSize,
	ArrayUnique,
	IsArray,
	IsEnum,
	IsOptional,
	IsString,
	IsUUID,
	Matches,
	MaxLength,
	MinLength,
	ValidateIf
} from 'class-validator';

import { EducationCatalogStatus } from '../../core/feature/education/model/education.catalog.status';

export class CreateAdminSectionRequestDto {

	@ApiProperty({ maxLength: 100, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(100)
	@Matches(/\S/)
	code!: string;

	@ApiProperty({ type: [String], format: 'uuid', minItems: 1 })
	@IsArray()
	@ArrayMinSize(1)
	@ArrayUnique()
	@IsUUID('4', { each: true })
	courseIdList!: string[];

	@ApiPropertyOptional({ maxLength: 10000 })
	@IsOptional()
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiProperty({ format: 'uuid' })
	@IsUUID()
	institutionId!: string;

	@ApiProperty({ maxLength: 35, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(35)
	@Matches(/\S/)
	language!: string;

	@ApiPropertyOptional({ type: [String], format: 'uuid' })
	@IsOptional()
	@IsArray()
	@ArrayUnique()
	@IsUUID('4', { each: true })
	instructorIdList?: string[];

	@ApiProperty({ maxLength: 160, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(160)
	@Matches(/\S/)
	name!: string;

	@ApiProperty({ maxLength: 160, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' })
	@IsString()
	@MaxLength(160)
	@Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
	slug!: string;

	@ApiPropertyOptional({ maxLength: 500 })
	@IsOptional()
	@IsString()
	@MaxLength(500)
	summary?: string;

	@ApiPropertyOptional({ type: [String], format: 'uuid' })
	@IsOptional()
	@IsArray()
	@ArrayUnique()
	@IsUUID('4', { each: true })
	taxonomyTermIdList?: string[];

}

export class UpdateAdminSectionRequestDto {

	@ApiPropertyOptional({ maxLength: 100, minLength: 1 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MinLength(1)
	@MaxLength(100)
	@Matches(/\S/)
	code?: string;

	@ApiPropertyOptional({ type: [String], format: 'uuid', minItems: 1 })
	@ValidateIf((_section, value) => value !== undefined)
	@IsArray()
	@ArrayMinSize(1)
	@ArrayUnique()
	@IsUUID('4', { each: true })
	courseIdList?: string[];

	@ApiPropertyOptional({ maxLength: 10000 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional({ maxLength: 35, minLength: 1 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MinLength(1)
	@MaxLength(35)
	@Matches(/\S/)
	language?: string;

	@ApiPropertyOptional({ type: [String], format: 'uuid' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayUnique()
	@IsUUID('4', { each: true })
	instructorIdList?: string[];

	@ApiPropertyOptional({ maxLength: 160, minLength: 1 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MinLength(1)
	@MaxLength(160)
	@Matches(/\S/)
	name?: string;

	@ApiPropertyOptional({ maxLength: 160, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(160)
	@Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
	slug?: string;

	@ApiPropertyOptional({ enum: EducationCatalogStatus, enumName: 'EducationCatalogStatus' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsEnum(EducationCatalogStatus)
	status?: EducationCatalogStatus;

	@ApiPropertyOptional({ maxLength: 500 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(500)
	summary?: string;

	@ApiPropertyOptional({ type: [String], format: 'uuid' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayUnique()
	@IsUUID('4', { each: true })
	taxonomyTermIdList?: string[];

}