import { raw } from '@mikro-orm/core';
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

	sectionList!: Section[];
	availableCountBySectionId!: Map<string, number>;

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

	async execute(
		searchQuery: string | undefined, limit: number, offset: number, institutionId?: string,
		availability?: 'available' | 'closed',
	): Promise<GetCatalogSectionFinderListQueryResult> {
		const queryBuilder = this.sectionRepository.createQueryBuilder('section')
			.leftJoinAndSelect('section.institution', 'institution')
			.leftJoinAndSelect('section.courseList', 'course')
			.leftJoinAndSelect('section.instructorList', 'instructor');
		if (institutionId) {
			queryBuilder.andWhere({ institution: institutionId });
		}

		const trimmedSearchQuery = searchQuery?.trim();
		if (trimmedSearchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(trimmedSearchQuery)}%`;
			const fieldList = ['section.name', 'section.code', 'section.slug', 'course.name', 'course.code', 'instructor.name'];
			const condition = fieldList.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			).join(' OR ');
			queryBuilder.andWhere(`(${condition})`, fieldList.map(() => searchPattern));
		}

		const availableListingSql = `
			FROM section_game_listing AS listing
			JOIN game_version AS version ON version.id = listing.game_version_id
			JOIN game ON game.id = version.game_id
			WHERE listing.revision_of IS NULL AND listing.published_at <= ?
				AND version.published_at <= ? AND game.published_at <= ?
				AND listing.start_at <= ? AND listing.end_at > ?
				AND (listing.license_end_at IS NULL OR listing.license_end_at > ?)
		`;
		const now = new Date();
		const dateList = [now, now, now, now, now, now];
		if (availability) {
			queryBuilder.andWhere(`${availability === 'closed' ? 'NOT ' : ''}EXISTS (
				SELECT 1 ${availableListingSql} AND listing.section_id = section.id
			)`, dateList);
		}
		queryBuilder.orderBy({ 'section.name': 'ASC', 'section.id': 'ASC' });
		queryBuilder.limit(limit).offset(offset);

		const [sectionList, totalItemCount] = await queryBuilder.getResultAndCount();
		const availableCountBySectionId = new Map<string, number>();
		if (sectionList.length) {
			const sectionIdList = sectionList.map(({ id }) => id!);
			const rowList = await this.sectionRepository.getEntityManager().execute<{ section_id: string; count: number }[]>(`
				SELECT listing.section_id, count(*)::int AS count ${availableListingSql}
				AND listing.section_id IN (?) GROUP BY listing.section_id
			`, [...dateList, sectionIdList]);
			for (const { section_id, count } of rowList) availableCountBySectionId.set(section_id, count);
		}
		return { sectionList, totalItemCount, availableCountBySectionId };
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