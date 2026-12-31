import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	IsEnum,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	IsUUID,
	Max,
	Min,
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import {
	GetCatalogSectionFinderListQueryResult,
	GetCatalogSectionListFilterByDto,
	GetCatalogSectionListQueryResult,
} from '../../core/feature/catalog/query/get.catalog.section.query';
import { type CourseType, courseTypeList } from '../../core/feature/education/model/course.entity';
import { EducationCatalogStatus } from '../../core/feature/education/model/education.catalog.status';
import { Section } from '../../core/feature/education/model/section.entity';
import { TaxonomyType } from '../../core/feature/taxonomy/model/taxonomy.term.entity';
import { MediaResponseDto } from '../media/media.dto';
import { InstitutionResponseDto } from './institution.dto';

export class GetSectionListQueryDto extends GetListRequestQueryParamsDto {

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	courseId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	taxonomyTermId?: string;

	@ApiPropertyOptional({ enum: EducationCatalogStatus, enumName: 'EducationCatalogStatus' })
	@IsOptional()
	@IsEnum(EducationCatalogStatus)
	status?: EducationCatalogStatus;

	override get filterBy(): GetCatalogSectionListFilterByDto {
		return GetCatalogSectionListFilterByDto.create({
			...super.filterBy,
			courseId: this.courseId,
			institutionId: this.institutionId,
			status: this.status,
			taxonomyTermId: this.taxonomyTermId,
		});
	}

}

export class GetSectionFinderListQueryDto {

	@ApiPropertyOptional({ enum: ['available', 'closed'] })
	@IsOptional()
	@IsIn(['available', 'closed'])
	availability?: 'available' | 'closed';

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional()
	@IsOptional()
	@IsString()
	q?: string;

	@ApiPropertyOptional({ default: 20, maximum: 50, minimum: 1 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(50)
	limit?: number;

	@ApiPropertyOptional({ minimum: 0 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	offset?: number;

}

export class SectionCourseResponseDto {

	@ApiProperty({ enum: courseTypeList })
	courseType!: CourseType;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	slug!: string;

}

class SectionTaxonomyTermResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ enum: TaxonomyType, enumName: 'TaxonomyType' })
	type!: TaxonomyType;

	@ApiProperty()
	label!: string;

	@ApiProperty()
	slug!: string;

}

class SectionInstructorResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

export class SectionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: InstitutionResponseDto })
	institution!: InstitutionResponseDto;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty()
	language!: string;

	@ApiPropertyOptional({ type: MediaResponseDto })
	cover?: MediaResponseDto;

	@ApiPropertyOptional()
	summary?: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiProperty({ enum: EducationCatalogStatus, enumName: 'EducationCatalogStatus' })
	status!: EducationCatalogStatus;

	@ApiProperty({ type: [SectionCourseResponseDto] })
	courseList!: SectionCourseResponseDto[];

	@ApiProperty({ type: [SectionInstructorResponseDto] })
	instructorList!: SectionInstructorResponseDto[];

	@ApiProperty({ type: [SectionTaxonomyTermResponseDto] })
	taxonomyTermList!: SectionTaxonomyTermResponseDto[];

	static fromEntity(section: Section): SectionResponseDto {
		return {
			code: section.code,
			cover: section.cover,
			courseList: section.courseList.getItems().map((course) => ({
				code: course.code,
				courseType: course.courseType,
				id: course.id!,
				name: course.name,
				slug: course.slug,
			})),
			description: section.description,
			id: section.id!,
			institution: InstitutionResponseDto.fromEntity(section.institution),
			language: section.language,
			instructorList: section.instructorList.getItems().map((instructor) => ({
				id: instructor.id!,
				name: instructor.name,
				slug: instructor.slug,
			})),
			name: section.name,
			slug: section.slug,
			status: section.status,
			summary: section.summary,
			taxonomyTermList: section.taxonomyTermList.getItems().map((term) => ({
				id: term.id!,
				label: term.label,
				slug: term.slug,
				type: term.type,
			})),
		};
	}

}

export class GetSectionResponseDto {

	@ApiProperty({ type: SectionResponseDto })
	section!: SectionResponseDto;

	static fromEntity(section: Section): GetSectionResponseDto {
		return { section: SectionResponseDto.fromEntity(section) };
	}

}

export class GetSectionListResponseDto {

	@ApiProperty({ type: [SectionResponseDto] })
	sectionList!: SectionResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: GetCatalogSectionListQueryResult): GetSectionListResponseDto {
		return {
			sectionList: result.sectionList.map(SectionResponseDto.fromEntity),
			totalItemCount: result.totalItemCount,
		};
	}

}

class SectionFinderInstitutionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

class SectionFinderResponseDto {

	@ApiProperty({ type: [SectionCourseResponseDto] })
	courseList!: SectionCourseResponseDto[];

	@ApiProperty({ type: [SectionInstructorResponseDto] })
	instructorList!: SectionInstructorResponseDto[];

	@ApiProperty({ minimum: 0 })
	availableGameCount!: number;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ type: SectionFinderInstitutionResponseDto })
	institution!: SectionFinderInstitutionResponseDto;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	slug!: string;

	@ApiPropertyOptional()
	summary?: string;

	@ApiPropertyOptional()
	description?: string;

	static fromEntity(section: Section, availableGameCount: number): SectionFinderResponseDto {
		return {
			availableGameCount,
			courseList: section.courseList.getItems().map(({ id, name, code, slug, courseType }) => ({ id: id!, name, code, slug, courseType })),
			instructorList: section.instructorList.getItems().map(({ id, name, slug }) => ({ id: id!, name, slug })),
			code: section.code,
			description: section.description,
			id: section.id!,
			institution: {
				id: section.institution.id!,
				name: section.institution.name,
				slug: section.institution.slug,
			},
			name: section.name,
			slug: section.slug,
			summary: section.summary,
		};
	}

}

export class GetSectionFinderListResponseDto {

	@ApiProperty({ type: [SectionFinderResponseDto] })
	sectionList!: SectionFinderResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: GetCatalogSectionFinderListQueryResult): GetSectionFinderListResponseDto {
		return {
			sectionList: result.sectionList.map((section) => SectionFinderResponseDto.fromEntity(section, result.availableCountBySectionId.get(section.id!) ?? 0)),
			totalItemCount: result.totalItemCount,
		};
	}

}