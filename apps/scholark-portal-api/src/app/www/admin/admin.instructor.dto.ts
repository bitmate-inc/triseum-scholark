import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import type { GetAdminInstructorListQueryData } from '../../core/feature/admin/query/get.admin.instructor.query';
import { Institution } from '../../core/feature/education/model/institution.entity';
import { Instructor } from '../../core/feature/education/model/instructor.entity';
import { InstructorUser } from '../../core/feature/education/model/instructor.user.entity';
import { Section } from '../../core/feature/education/model/section.entity';
import { User } from '../../core/feature/user/model/user.entity';
import { type AdminSort, DirectorySort } from './admin.directory.sort.dto';

export class GetAdminInstructorListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('instructor')
	sort?: AdminSort<'instructor'>;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	get adminFilterBy(): GetAdminInstructorListQueryData['filterBy'] {
		return { institutionId: this.institutionId, q: this.q };
	}

}

export class AdminInstructorListItemResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty()
	hasAccount!: boolean;

	static fromEntity(instructor: Instructor, hasAccount: boolean): AdminInstructorListItemResponseDto {
		return { hasAccount, id: instructor.id!, name: instructor.name, slug: instructor.slug };
	}

}

class AdminInstructorInstitutionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

}

class AdminInstructorSectionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty({ type: () => AdminInstructorInstitutionResponseDto })
	institution!: AdminInstructorInstitutionResponseDto;

	static fromEntity(section: Section): AdminInstructorSectionResponseDto {
		return {
			code: section.code,
			id: section.id!,
			institution: {
				id: section.institution.id!,
				name: section.institution.name,
				slug: section.institution.slug,
			},
			name: section.name,
			slug: section.slug,
		};
	}

}

class AdminInstructorAccountUserResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	email!: string;

	@ApiPropertyOptional()
	firstName?: string;

	@ApiPropertyOptional()
	lastName?: string;

	static fromEntity(user: User): AdminInstructorAccountUserResponseDto {
		return { email: user.email, firstName: user.firstName, id: user.id!, lastName: user.lastName };
	}

}

export class AdminInstructorResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	name!: string;

	@ApiProperty()
	slug!: string;

	@ApiProperty({ type: [AdminInstructorInstitutionResponseDto] })
	institutionList!: AdminInstructorInstitutionResponseDto[];

	@ApiProperty({ type: [AdminInstructorSectionResponseDto] })
	sectionList!: AdminInstructorSectionResponseDto[];

	@ApiPropertyOptional({ type: AdminInstructorAccountUserResponseDto })
	accountUser?: AdminInstructorAccountUserResponseDto;

	static fromQueryResult(result: {
		sectionList: Section[];
		instructor: Instructor;
		instructorUser?: InstructorUser;
		institutionList: Institution[];
	}): AdminInstructorResponseDto {
		return {
			accountUser: result.instructorUser ? AdminInstructorAccountUserResponseDto.fromEntity(result.instructorUser.user) : undefined,
			sectionList: result.sectionList.map(AdminInstructorSectionResponseDto.fromEntity),
			id: result.instructor.id!,
			institutionList: result.institutionList.map(({ id, name, slug }) => ({ id: id!, name, slug })),
			name: result.instructor.name,
			slug: result.instructor.slug,
		};
	}

}

export class GetAdminInstructorListResponseDto {

	@ApiProperty({ type: [AdminInstructorListItemResponseDto] })
	instructorList!: AdminInstructorListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: {
		instructorIdWithAccountSet: Set<string>;
		instructorList: Instructor[];
		totalItemCount: number;
	}): GetAdminInstructorListResponseDto {
		return {
			instructorList: result.instructorList.map((instructor) =>
				AdminInstructorListItemResponseDto.fromEntity(
					instructor,
					result.instructorIdWithAccountSet.has(instructor.id!),
				),
			),
			totalItemCount: result.totalItemCount,
		};
	}

}

export class GetAdminInstructorResponseDto {

	@ApiProperty({ type: AdminInstructorResponseDto })
	instructor!: AdminInstructorResponseDto;

	static fromQueryResult(result: {
		sectionList: Section[];
		instructor: Instructor;
		instructorUser?: InstructorUser;
		institutionList: Institution[];
	}): GetAdminInstructorResponseDto {
		return { instructor: AdminInstructorResponseDto.fromQueryResult(result) };
	}

}