import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	ArrayMaxSize,
	IsArray,
	IsBoolean,
	IsDateString,
	IsIn,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	IsUrl,
	Matches,
	MaxLength,
	Min,
	ValidateIf,
	ValidateNested,
} from 'class-validator';

import type {
	GameProgressEventMapping,
	GameProgressMetricDefinition,
	GameProgressSectionDefinition,
	GameProgressStructure,
} from '../../core/feature/game/model/game.progress.structure';

class AdminGameProgressMetricDefinitionDto implements GameProgressMetricDefinition {

	@ApiProperty({ maxLength: 120 })
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	key!: string;

	@ApiProperty({ maxLength: 200 })
	@IsString()
	@IsNotEmpty()
	@MaxLength(200)
	label!: string;

	@ApiPropertyOptional({ minimum: 0.01, type: Number })
	@ValidateIf((_object, value) => value !== undefined)
	@IsNumber({ allowNaN: false, allowInfinity: false })
	@Min(0.01)
	pointsPossible?: number;

}

class AdminGameProgressSectionDefinitionDto implements GameProgressSectionDefinition {

	@ApiProperty({ maxLength: 200, pattern: '^(0|[1-9]\\d*)(\\.(0|[1-9]\\d*))*$' })
	@IsString()
	@Matches(/^(0|[1-9]\d*)(\.(0|[1-9]\d*))*$/)
	sectionIndex!: string;

	@ApiProperty({ maxLength: 200 })
	@IsString()
	@IsNotEmpty()
	@MaxLength(200)
	label!: string;

	@ApiProperty({ type: [AdminGameProgressMetricDefinitionDto], maxItems: 100 })
	@IsArray()
	@ArrayMaxSize(100)
	@ValidateNested({ each: true })
	@Type(() => AdminGameProgressMetricDefinitionDto)
	metricList!: AdminGameProgressMetricDefinitionDto[];

}

class AdminProgressEventMetricDto {

	@ApiProperty()
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	key!: string;

	@ApiProperty()
	@IsString()
	@Matches(/^[\w-]+(?:\.[\w-]+)*$/)
	@MaxLength(200)
	path!: string;

	@ApiProperty({ enum: ['latest', 'maximum'] })
	@IsIn(['latest', 'maximum'])
	aggregate!: 'latest' | 'maximum';

}

class AdminProgressEventMappingDto implements GameProgressEventMapping {

	@ApiProperty()
	@IsString()
	@IsNotEmpty()
	@MaxLength(200)
	eventType!: string;

	@ApiProperty()
	@IsInt()
	@Min(1)
	eventSchemaVersion!: number;

	@ApiProperty()
	@IsString()
	@MaxLength(200)
	sectionIndex!: string;

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@Matches(/^[\w-]+(?:\.[\w-]+)*$/)
	@MaxLength(200)
	matchPath?: string;

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@Matches(/^[\w-]+(?:\.[\w-]+)*$/)
	@MaxLength(200)
	sectionPath?: string;

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(200)
	matchValue?: string;

	@ApiPropertyOptional()
	@ValidateIf((_object, value) => value !== undefined)
	@IsBoolean()
	complete?: boolean;

	@ApiPropertyOptional({ type: [AdminProgressEventMetricDto] })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayMaxSize(100)
	@ValidateNested({ each: true })
	@Type(() => AdminProgressEventMetricDto)
	metrics?: AdminProgressEventMetricDto[];

}

export class AdminGameProgressStructureDto implements GameProgressStructure {

	@ApiPropertyOptional({ type: [AdminProgressEventMappingDto] })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayMaxSize(1000)
	@ValidateNested({ each: true })
	@Type(() => AdminProgressEventMappingDto)
	eventMappings?: AdminProgressEventMappingDto[];

	@ApiProperty({ minimum: 1 })
	@IsInt()
	@Min(1)
	schemaVersion!: number;

	@ApiProperty({ type: [AdminGameProgressSectionDefinitionDto], maxItems: 1000 })
	@IsArray()
	@ArrayMaxSize(1000)
	@ValidateNested({ each: true })
	@Type(() => AdminGameProgressSectionDefinitionDto)
	sectionList!: AdminGameProgressSectionDefinitionDto[];

}

export class CreateAdminGameVersionRequestDto {

	@ApiProperty({ maxLength: 120 })
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	publisherVersion!: string;

	@ApiPropertyOptional({ maxLength: 10000 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiPropertyOptional({ type: String, format: 'uri', nullable: true })
	@IsOptional()
	@IsUrl({ protocols: ['http', 'https'], require_protocol: true })
	runUrl?: string | null;

	@ApiPropertyOptional({ type: AdminGameProgressStructureDto })
	@IsOptional()
	@ValidateNested()
	@Type(() => AdminGameProgressStructureDto)
	progressStructure?: AdminGameProgressStructureDto;

	@ApiPropertyOptional({ format: 'date-time' })
	@IsOptional()
	@IsDateString()
	publishedAt?: string;

	@ApiPropertyOptional({ format: 'date' })
	@IsOptional()
	@IsDateString({ strict: true })
	@Matches(/^\d{4}-\d{2}-\d{2}$/)
	supportedUntil?: string;

}

export class UpdateAdminGameVersionRequestDto {

	@ApiPropertyOptional({ minimum: 0 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsInt()
	@Min(0)
	expectedRevision?: number;

	@ApiPropertyOptional({ type: [AdminProgressEventMappingDto] })
	@ValidateIf((_object, value) => value !== undefined)
	@IsArray()
	@ArrayMaxSize(1000)
	@ValidateNested({ each: true })
	@Type(() => AdminProgressEventMappingDto)
	eventMappings?: AdminProgressEventMappingDto[];

	@ApiPropertyOptional({ maxLength: 120 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@IsNotEmpty()
	@MaxLength(120)
	publisherVersion?: string;

	@ApiPropertyOptional({ maxLength: 10000 })
	@ValidateIf((_object, value) => value !== undefined)
	@IsString()
	@MaxLength(10000)
	description?: string;

	@ApiPropertyOptional({ type: String, format: 'uri', nullable: true })
	@IsOptional()
	@IsUrl({ protocols: ['http', 'https'], require_protocol: true })
	runUrl?: string | null;

	@ApiPropertyOptional({ type: AdminGameProgressStructureDto, nullable: true })
	@ValidateIf((_object, value) => value !== null && value !== undefined)
	@ValidateNested()
	@Type(() => AdminGameProgressStructureDto)
	progressStructure?: AdminGameProgressStructureDto | null;

	@ApiPropertyOptional({ format: 'date-time', nullable: true })
	@IsOptional()
	@IsDateString()
	publishedAt?: string | null;

	@ApiPropertyOptional({ format: 'date', nullable: true })
	@IsOptional()
	@IsDateString({ strict: true })
	@Matches(/^\d{4}-\d{2}-\d{2}$/)
	supportedUntil?: string | null;

}