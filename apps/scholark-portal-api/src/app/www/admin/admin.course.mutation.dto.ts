import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEnum,
	IsIn,
	IsOptional,
	IsString,
	IsUUID,
	Matches,
	MaxLength,
	MinLength,
	ValidateIf,
} from 'class-validator';

import { type CourseType, courseTypeList } from '../../core/feature/education/model/course.entity';
import { EducationCatalogStatus } from '../../core/feature/education/model/education.catalog.status';

export class CreateAdminCourseRequestDto {

	@ApiPropertyOptional({ maxLength: 10000 })
	@IsOptional()
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiPropertyOptional({ enum: courseTypeList })
	@IsOptional()
	@IsIn(courseTypeList)
	courseType?: CourseType;

	@ApiProperty({ format: 'uuid' })
	@IsUUID()
	institutionId!: string;

	@ApiProperty({ maxLength: 160, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(160)
	@Matches(/\S/)
	name!: string;

	@ApiProperty({ maxLength: 100, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(100)
	@Matches(/\S/)
	code!: string;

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

}

export class UpdateAdminCourseRequestDto {

	@ApiPropertyOptional({ maxLength: 10000 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiPropertyOptional({ enum: courseTypeList })
	@ValidateIf((_object, value) => value !== undefined)
	@IsIn(courseTypeList)
	courseType?: CourseType;

	@ApiPropertyOptional({ maxLength: 100, minLength: 1 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MinLength(1)
	@MaxLength(100)
	@Matches(/\S/)
	code?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@ValidateIf((_object, value) => value !== undefined)
	@IsUUID()
	institutionId?: string;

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

}