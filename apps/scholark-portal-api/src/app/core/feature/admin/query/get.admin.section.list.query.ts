import { raw } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { OrderByDto, PaginationDto } from '../../../../../lib/entity/query/query.dto';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery
} from '../../catalog/query/catalog.search';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { Section } from '../../education/model/section.entity';

export interface GetAdminSectionListQueryData {
	filterBy?: {
		courseId?: string;
		institutionId?: string;
		q?: string;
		status?: EducationCatalogStatus;
	};
	pagination?: PaginationDto;
	orderBy?: OrderByDto;
}

@Injectable()
export class GetAdminSectionListQuery {

	constructor(
		@InjectRepository(Section)
		private readonly sectionRepository: EntityRepository<Section>,
	) {}

	async execute(data: GetAdminSectionListQueryData): Promise<{ sectionList: Section[]; totalItemCount: number }> {
		const queryBuilder = this.sectionRepository.createQueryBuilder('section')
			.leftJoinAndSelect('section.institution', 'institution');

		if (data.filterBy?.institutionId) {
			queryBuilder.andWhere({ institution: data.filterBy.institutionId });
		}

		if (data.filterBy?.courseId) {
			queryBuilder.andWhere({ courseList: data.filterBy.courseId });
		}

		if (data.filterBy?.status) {
			queryBuilder.andWhere({ status: data.filterBy.status });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			queryBuilder.andWhere({
				$or: ['name', 'code', 'slug'].map((property) => ({
					[raw((alias) => `translate(lower(${alias}.${property}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}')`)]: {
						$like: searchPattern,
					},
				})),
			});
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, data.orderBy, 'section.name', 'ASC');

		const [sectionList, totalItemCount] = await queryBuilder.getResultAndCount();
		await this.sectionRepository.getEntityManager().populate(sectionList, ['courseList']);
		return { sectionList, totalItemCount };
	}

}
