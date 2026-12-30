import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

import type { OrderByDto } from '../../../lib/entity/query/query.dto';
import { GetCourseListQueryDto } from '../catalog/course.dto';
import { GetInstitutionListQueryDto } from '../catalog/institution.dto';
import { GetSectionListQueryDto } from '../catalog/section.dto';

const institutionOrderBy = {
	'status-asc': { 'institution.status': 'asc', 'institution.name': 'asc' },
	'status-desc': { 'institution.status': 'desc', 'institution.name': 'asc' },
	'name-asc': { 'institution.name': 'asc' },
	'name-desc': { 'institution.name': 'desc' },
	'created-desc': { 'institution.createdAt': 'desc' },
	'created-asc': { 'institution.createdAt': 'asc' },
} satisfies Record<string, OrderByDto>;

const courseOrderBy = {
	'name-asc': { 'course.name': 'asc' },
	'name-desc': { 'course.name': 'desc' },
	'code-asc': { 'course.code': 'asc' },
	'code-desc': { 'course.code': 'desc' },
	'institution-asc': { 'institution.name': 'asc', 'course.name': 'asc' },
} satisfies Record<string, OrderByDto>;

const sectionOrderBy = {
	'name-asc': { 'section.name': 'asc' },
	'name-desc': { 'section.name': 'desc' },
	'code-asc': { 'section.code': 'asc' },
	'code-desc': { 'section.code': 'desc' },
	'institution-asc': { 'institution.name': 'asc', 'section.name': 'asc' },
} satisfies Record<string, OrderByDto>;

export class GetAdminInstitutionListQueryDto extends GetInstitutionListQueryDto {

	@ApiPropertyOptional({ enum: Object.keys(institutionOrderBy) })
	@IsOptional()
	@IsIn(Object.keys(institutionOrderBy))
	sort?: keyof typeof institutionOrderBy;

	get orderBy(): OrderByDto | undefined {
		return this.sort ? institutionOrderBy[this.sort] : undefined;
	}

}

export class GetAdminCourseListQueryDto extends GetCourseListQueryDto {

	@ApiPropertyOptional({ enum: Object.keys(courseOrderBy) })
	@IsOptional()
	@IsIn(Object.keys(courseOrderBy))
	sort?: keyof typeof courseOrderBy;

	get orderBy(): OrderByDto | undefined {
		return this.sort ? courseOrderBy[this.sort] : undefined;
	}

}

export class GetAdminSectionListQueryDto extends GetSectionListQueryDto {

	@ApiPropertyOptional({ enum: Object.keys(sectionOrderBy) })
	@IsOptional()
	@IsIn(Object.keys(sectionOrderBy))
	sort?: keyof typeof sectionOrderBy;

	get orderBy(): OrderByDto | undefined {
		return this.sort ? sectionOrderBy[this.sort] : undefined;
	}

}
