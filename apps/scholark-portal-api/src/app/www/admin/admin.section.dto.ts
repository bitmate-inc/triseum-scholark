import { ApiProperty } from '@nestjs/swagger';

import { EducationCatalogStatus } from '../../core/feature/education/model/education.catalog.status';
import { Section } from '../../core/feature/education/model/section.entity';
import { InstitutionResponseDto } from '../catalog/institution.dto';
import { SectionCourseResponseDto } from '../catalog/section.dto';

export class AdminSectionListItemResponseDto {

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

	@ApiProperty({ type: [SectionCourseResponseDto] })
	courseList!: SectionCourseResponseDto[];

	@ApiProperty({ enum: EducationCatalogStatus, enumName: 'EducationCatalogStatus' })
	status!: EducationCatalogStatus;

	static fromEntity(section: Section): AdminSectionListItemResponseDto {
		return {
			code: section.code,
			id: section.id!,
			institution: InstitutionResponseDto.fromEntity(section.institution),
			language: section.language,
			name: section.name,
			courseList: section.courseList.getItems().map(({ code, courseType, id, name, slug }) => ({ code, courseType, id: id!, name, slug })),
			slug: section.slug,
			status: section.status,
		};
	}

}

export class GetAdminSectionListResponseDto {

	@ApiProperty({ type: [AdminSectionListItemResponseDto] })
	sectionList!: AdminSectionListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(
		result: Awaited<ReturnType<import('../../core/feature/admin/query/get.admin.section.list.query').GetAdminSectionListQuery['execute']>>,
	): GetAdminSectionListResponseDto {
		return {
			sectionList: result.sectionList.map(AdminSectionListItemResponseDto.fromEntity),
			totalItemCount: result.totalItemCount,
		};
	}

}