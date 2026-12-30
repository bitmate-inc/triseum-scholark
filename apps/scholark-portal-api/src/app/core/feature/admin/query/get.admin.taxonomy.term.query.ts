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
import { Section } from '../../education/model/section.entity';
import { Game } from '../../game/model/game.entity';
import { TaxonomyTerm, TaxonomyType } from '../../taxonomy/model/taxonomy.term.entity';
import { adminOrderBy, type AdminSort } from './admin.directory.sort';

export interface GetAdminTaxonomyTermListQueryData {
	filterBy?: { q?: string; type?: TaxonomyType };
	pagination?: PaginationDto;
	sort?: AdminSort<'taxonomy'>;
}

@Injectable()
export class GetAdminTaxonomyTermListQuery {

	constructor(
		@InjectRepository(TaxonomyTerm)
		private readonly taxonomyTermRepository: EntityRepository<TaxonomyTerm>,
	) {}

	async getUsage(id: string, offset = 0, limit = 15) {
		const entityManager = this.taxonomyTermRepository.getEntityManager();
		const [games, sections] = await Promise.all([
			entityManager.findAndCount(Game, { taxonomyList: { taxonomyTerm: id } }, {
				fields: ['id', 'title'], limit, offset, orderBy: { title: 'ASC', id: 'ASC' },
			}),
			entityManager.findAndCount(Section, { taxonomyTermList: id }, {
				fields: ['id', 'name'], limit, offset, orderBy: { name: 'ASC', id: 'ASC' },
			}),
		]);
		return {
			games: games[0].map(({ id: gameId, title }) => ({ id: gameId!, name: title })),
			gameCount: games[1],
			sections: sections[0].map(({ id: sectionId, name }) => ({ id: sectionId!, name })),
			sectionCount: sections[1],
		};
	}

	async execute(data: GetAdminTaxonomyTermListQueryData): Promise<{ taxonomyTermList: TaxonomyTerm[]; totalItemCount: number }> {
		const queryBuilder = this.taxonomyTermRepository.createQueryBuilder('taxonomyTerm');
		const searchQuery = data.filterBy?.q?.trim();

		if (data.filterBy?.type) {
			queryBuilder.andWhere({ type: data.filterBy.type });
		}

		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = ['"taxonomyTerm"."label"', '"taxonomyTerm"."slug"'];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('taxonomy', data.sort) ?? { 'taxonomyTerm.type': 'asc', 'taxonomyTerm.label': 'asc' });

		const [taxonomyTermList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { taxonomyTermList, totalItemCount };
	}

}