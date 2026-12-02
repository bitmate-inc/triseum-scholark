import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery,
} from '../../catalog/query/catalog.search';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { GameLicense } from '../../game/model/game.license.entity';
import type { User } from '../../user/model/user.entity';

export interface GetAdminSectionGameListingListQueryData {
	filterBy?: {
		sectionId?: string;
		gameId?: string;
		institutionId?: string;
		q?: string;
	};
	pagination?: PaginationDto;
}

export interface GetAdminSectionGameListingQueryData {
	filterBy?: { id?: string };
}

function addSectionGameListingRelations(
	queryBuilder: ReturnType<EntityRepository<SectionGameListing>['createQueryBuilder']>,
): void {
	queryBuilder
		.leftJoinAndSelect('sectionGameListing.section', 'section')
		.leftJoinAndSelect('section.institution', 'institution')
		.leftJoinAndSelect('sectionGameListing.gameVersion', 'gameVersion')
		.leftJoinAndSelect('sectionGameListing.customization', 'customization')
		.leftJoinAndSelect('gameVersion.game', 'game')
		.leftJoinAndSelect('game.publisher', 'publisher');
}

@Injectable()
export class GetAdminSectionGameListingListQuery {

	constructor(
		@InjectRepository(SectionGameListing)
		private readonly sectionGameListingRepository: EntityRepository<SectionGameListing>,
	) {}

	async execute(data: GetAdminSectionGameListingListQueryData): Promise<{ sectionGameListingList: SectionGameListing[]; totalItemCount: number }> {
		const queryBuilder = this.sectionGameListingRepository.createQueryBuilder('sectionGameListing');
		addSectionGameListingRelations(queryBuilder);

		if (data.filterBy?.institutionId) {
			queryBuilder.andWhere({ section: { institution: data.filterBy.institutionId } });
		}
		if (data.filterBy?.sectionId) {
			queryBuilder.andWhere({ section: data.filterBy.sectionId });
		}
		if (data.filterBy?.gameId) {
			queryBuilder.andWhere({ gameVersion: { game: data.filterBy.gameId } });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = ['section.name', 'section.code', 'section.slug', 'game.title', 'game.slug'];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, undefined, 'sectionGameListing.startAt', 'DESC');

		const [sectionGameListingList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { sectionGameListingList, totalItemCount };
	}

}

@Injectable()
export class GetAdminSectionGameListingQuery {

	constructor(
		private readonly entityManager: EntityManager,
		@InjectRepository(SectionGameListing)
		private readonly sectionGameListingRepository: EntityRepository<SectionGameListing>,
	) {}

	async execute(data: GetAdminSectionGameListingQueryData): Promise<{ sectionGameListing?: SectionGameListing }> {
		if (!data.filterBy?.id) {
			return { sectionGameListing: undefined };
		}

		const queryBuilder = this.sectionGameListingRepository.createQueryBuilder('sectionGameListing');
		addSectionGameListingRelations(queryBuilder);
		queryBuilder.where({ id: data.filterBy.id });

		return { sectionGameListing: (await queryBuilder.getSingleResult()) ?? undefined };
	}

	async getUserList(sectionGameListingId: string): Promise<User[]> {
		const licenseList = await this.entityManager.find(
			GameLicense,
			{ sectionGameListing: sectionGameListingId },
			{ populate: ['user'], orderBy: { user: { email: 'ASC' } } },
		);
		return [...new Set(licenseList.map(({ user }) => user))];
	}

}
