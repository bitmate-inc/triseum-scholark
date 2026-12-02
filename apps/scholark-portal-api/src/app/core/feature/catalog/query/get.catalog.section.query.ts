import { type Loaded,raw } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { Type } from 'class-transformer';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import { GetListQueryData, GetListQueryResult } from '../../../../../lib/entity/query/get.list.query';
import { GetOneQueryData } from '../../../../../lib/entity/query/get.one.query';
import { GetListFilterByDto, GetOneFilterByDto } from '../../../../../lib/entity/query/query.dto';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { Section } from '../../education/model/section.entity';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery,
} from './catalog.search';

export class GetCatalogSectionListFilterByDto extends GetListFilterByDto {

	institutionId?: string;
	courseId?: string;
	taxonomyTermId?: string;
	status?: EducationCatalogStatus;

}

export class GetCatalogSectionListQueryData extends GetListQueryData {

	@Type(() => GetCatalogSectionListFilterByDto)
	declare filterBy?: GetCatalogSectionListFilterByDto;

}

export class GetCatalogSectionListQueryResult extends GetListQueryResult {

	sectionList!: Section[];

}

export class GetCatalogSectionFinderListQueryResult extends GetListQueryResult {

	sectionList!: Loaded<Section, 'institution', 'id' | 'name' | 'code' | 'slug' | 'summary' | 'description'>[];

}

export class GetCatalogSectionFilterByDto extends GetOneFilterByDto {

	slug?: string;

}

export class GetCatalogSectionQueryData extends GetOneQueryData {

	@Type(() => GetCatalogSectionFilterByDto)
	declare filterBy?: GetCatalogSectionFilterByDto;

}

export class GetCatalogSectionQueryResult extends StaticFactory {

	section?: Section;

}

function addSectionRelations(queryBuilder: ReturnType<EntityRepository<Section>['createQueryBuilder']>): void {
	queryBuilder
		.leftJoinAndSelect('section.institution', 'institution')
		.leftJoinAndSelect('section.courseList', 'course')
		.leftJoinAndSelect('section.instructorList', 'instructor')
		.leftJoinAndSelect('section.taxonomyTermList', 'taxonomyTerm');
}

@Injectable()
export class GetCatalogSectionListQuery {

	constructor(
		@InjectRepository(Section)
		private readonly sectionRepository: EntityRepository<Section>,
	) {}

	async execute(data: GetCatalogSectionListQueryData): Promise<GetCatalogSectionListQueryResult> {
		const queryBuilder = this.sectionRepository.createQueryBuilder('section');
		addSectionRelations(queryBuilder);
		queryBuilder.distinct();

		if (data.filterBy?.id) {
			queryBuilder.andWhere({ id: { $in: data.filterBy.id } });
		}

		if (data.filterBy?.institutionId) {
			queryBuilder.andWhere({ institution: data.filterBy.institutionId });
		}

		if (data.filterBy?.courseId) {
			queryBuilder.andWhere({ courseList: data.filterBy.courseId });
		}

		if (data.filterBy?.taxonomyTermId) {
			queryBuilder.andWhere({ taxonomyTermList: data.filterBy.taxonomyTermId });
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
		return { sectionList, totalItemCount };
	}

}

@Injectable()
export class GetCatalogSectionFinderListQuery {

	constructor(
		@InjectRepository(Section)
		private readonly sectionRepository: EntityRepository<Section>,
	) {}

	async execute(searchQuery: string | undefined, limit: number, offset: number, institutionId?: string): Promise<GetCatalogSectionFinderListQueryResult> {
		const queryBuilder = this.sectionRepository.createQueryBuilder('section')
			.leftJoinAndSelect('section.institution', 'institution');
		if (institutionId) {
			queryBuilder.andWhere({ institution: institutionId });
		}

		const trimmedSearchQuery = searchQuery?.trim();
		if (trimmedSearchQuery) {
			const normalizedSearchQuery = normalizeCatalogSearchQuery(trimmedSearchQuery);
			const searchPattern = `%${normalizedSearchQuery}%`;
			queryBuilder.andWhere({
				$or: ['name', 'code', 'slug'].map((property) => ({
					[raw((alias) => `translate(lower(${alias}.${property}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}')`)]: {
						$like: searchPattern,
					},
				})),
			});
		}
		queryBuilder.orderBy({ 'section.name': 'ASC' });
		queryBuilder.limit(limit).offset(offset);

		const [sectionList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { sectionList, totalItemCount };
	}

}

@Injectable()
export class GetCatalogSectionQuery {

	constructor(
		@InjectRepository(Section)
		private readonly sectionRepository: EntityRepository<Section>,
	) {}

	async execute(data: GetCatalogSectionQueryData): Promise<GetCatalogSectionQueryResult> {
		if (!data.filterBy?.id && !data.filterBy?.slug) {
			return { section: undefined };
		}

		const queryBuilder = this.sectionRepository.createQueryBuilder('section');
		addSectionRelations(queryBuilder);
		queryBuilder.where({
			...(data.filterBy.id ? { id: data.filterBy.id } : {}),
			...(data.filterBy.slug ? { slug: data.filterBy.slug } : {}),
		});

		const section = await queryBuilder.getSingleResult();
		return { section: section ?? undefined };
	}

}