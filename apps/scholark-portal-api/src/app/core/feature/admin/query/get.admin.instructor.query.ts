import { raw } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery,
} from '../../catalog/query/catalog.search';
import { Institution } from '../../education/model/institution.entity';
import { Instructor } from '../../education/model/instructor.entity';
import { InstructorUser } from '../../education/model/instructor.user.entity';
import { Section } from '../../education/model/section.entity';
import { InstructorUserRepository } from '../../education/repository/instructor.user.repository';
import { adminOrderBy, type AdminSort } from './admin.directory.sort';

export interface GetAdminInstructorListQueryData {
	filterBy?: {
		institutionId?: string;
		q?: string;
	};
	pagination?: PaginationDto;
	sort?: AdminSort<'instructor'>;
}

export interface GetAdminInstructorQueryData {
	filterBy?: { id?: string };
}

@Injectable()
export class GetAdminInstructorListQuery {

	constructor(
		@InjectRepository(Instructor)
		private readonly instructorRepository: EntityRepository<Instructor>,
		@InjectRepository(Institution)
		private readonly institutionRepository: EntityRepository<Institution>,
		private readonly instructorUserRepository: InstructorUserRepository,
	) {}

	async execute(data: GetAdminInstructorListQueryData): Promise<{
		instructorIdWithAccountSet: Set<string>;
		instructorList: Instructor[];
		totalItemCount: number;
	}> {
		const queryBuilder = this.instructorRepository.createQueryBuilder('instructor');

		if (data.filterBy?.institutionId) {
			const institution = await this.institutionRepository.findOne(
				{ id: data.filterBy.institutionId },
				{ populate: ['instructorList'] },
			);
			const instructorIds = institution?.instructorList.getIdentifiers() ?? [];
			if (instructorIds.length === 0) {
				return { instructorIdWithAccountSet: new Set(), instructorList: [], totalItemCount: 0 };
			}
			queryBuilder.andWhere({ id: { $in: instructorIds } });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			queryBuilder.andWhere({
				$or: ['name', 'slug'].map((property) => ({
					[raw((alias) => `translate(lower(${alias}.${property}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}')`)]: {
						$like: searchPattern,
					},
				})),
			});
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('instructor', data.sort), 'instructor.name', 'ASC');

		const [instructorList, totalItemCount] = await queryBuilder.getResultAndCount();
		const instructorUserList = await this.instructorUserRepository.findByInstructorIdList(
			instructorList.map(({ id }) => id!),
		);

		return {
			instructorIdWithAccountSet: new Set(instructorUserList.map(({ instructor }) => instructor.id!)),
			instructorList,
			totalItemCount,
		};
	}

}

@Injectable()
export class GetAdminInstructorQuery {

	constructor(
		@InjectRepository(Instructor)
		private readonly instructorRepository: EntityRepository<Instructor>,
		@InjectRepository(Institution)
		private readonly institutionRepository: EntityRepository<Institution>,
		@InjectRepository(Section)
		private readonly sectionRepository: EntityRepository<Section>,
		private readonly instructorUserRepository: InstructorUserRepository,
	) {}

	async execute(data: GetAdminInstructorQueryData): Promise<{
		sectionList: Section[];
		instructor?: Instructor;
		instructorUser?: InstructorUser;
		institutionList: Institution[];
	}> {
		if (!data.filterBy?.id) {
			return { sectionList: [], institutionList: [] };
		}

		const instructor = await this.instructorRepository.findOne({ id: data.filterBy.id });
		if (!instructor) {
			return { sectionList: [], institutionList: [] };
		}

		const [institutionList, sectionList, instructorUser] = await Promise.all([
			this.institutionRepository.find({ instructorList: instructor.id! }),
			this.sectionRepository.find(
				{ instructorList: instructor.id! },
				{ populate: ['institution'], orderBy: { name: 'ASC' } },
			),
			this.instructorUserRepository.findByInstructorId(instructor.id!),
		]);

		return { sectionList, instructor, instructorUser: instructorUser ?? undefined, institutionList };
	}

}