import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { PublicGameListing } from '../../game/model/public.game.listing.entity';
import { adminOrderBy, type AdminSort } from './admin.directory.sort';
import { type AdminListingState, adminListingStateFilter } from './admin.listing.state';
import { adminListingAvailabilitySql,type AdminSectionGameAvailability } from './admin.section.game.availability';

export type AdminGameListingType = 'public' | 'section';

export interface GetAdminGameListingListQueryData {
	filterBy?: { q?: string; state?: AdminListingState; openWindow?: boolean; availability?: AdminSectionGameAvailability; type: AdminGameListingType };
	pagination?: PaginationDto;
	sort?: AdminSort<'gameListing'>;
}

@Injectable()
export class GetAdminGameListingListQuery {

	constructor(
		@InjectRepository(PublicGameListing)
		private readonly publicGameListingRepository: EntityRepository<PublicGameListing>,
		@InjectRepository(SectionGameListing)
		private readonly sectionGameListingRepository: EntityRepository<SectionGameListing>,
	) {}

	async execute(data: GetAdminGameListingListQueryData): Promise<{
		listingList: (PublicGameListing | SectionGameListing)[];
		totalItemCount: number;
	}> {
		const listingType = data.filterBy?.type ?? 'public';
		const searchQuery = data.filterBy?.q?.trim();
		if (listingType === 'public') {
			const queryBuilder = this.publicGameListingRepository.createQueryBuilder('listing')
				.leftJoinAndSelect('listing.gameVersion', 'gameVersion')
				.leftJoinAndSelect('gameVersion.game', 'game')
				.leftJoinAndSelect('game.publisher', 'publisher')
				.leftJoinAndSelect('listing.priceGroupList', 'priceGroup')
				.leftJoinAndSelect('priceGroup.languageList', 'priceGroupLanguage')
				.where({ revisionOf: null });

			if (data.filterBy?.state) {
				queryBuilder.andWhere(adminListingStateFilter(data.filterBy.state));
				if (data.filterBy.state === 'active' || data.filterBy.state === 'expiring') queryBuilder.andWhere({ isAvailable: true });
			}
			const availabilitySql = adminListingAvailabilitySql('listing', true);
			if (data.filterBy?.openWindow) queryBuilder.andWhere(`(${availabilitySql}) <> 'closed'`);
			if (data.filterBy?.availability) queryBuilder.andWhere(`(${availabilitySql}) = ?`, [data.filterBy.availability]);
			if (searchQuery) {
				const searchPattern = `%${searchQuery}%`;
				queryBuilder.andWhere({
					$or: [
						{ gameVersion: { game: { title: { $ilike: searchPattern } } } },
						{ gameVersion: { game: { slug: { $ilike: searchPattern } } } },
						{ gameVersion: { game: { publisher: { name: { $ilike: searchPattern } } } } },
						{ gameVersion: { game: { publisher: { slug: { $ilike: searchPattern } } } } },
					],
				});
			}

			addPagination(queryBuilder, data.pagination);
			addOrderBy(queryBuilder, adminOrderBy('gameListing', data.sort), 'listing.createdAt', 'DESC');
			const [listingList, totalItemCount] = await queryBuilder.getResultAndCount();
			return { listingList, totalItemCount };
		}

		const queryBuilder = this.sectionGameListingRepository.createQueryBuilder('listing')
			.leftJoinAndSelect('listing.section', 'section')
			.leftJoinAndSelect('section.institution', 'institution')
			.leftJoinAndSelect('listing.gameVersion', 'gameVersion')
			.leftJoinAndSelect('gameVersion.game', 'game')
			.leftJoinAndSelect('game.publisher', 'publisher');

		if (searchQuery) {
			const searchPattern = `%${searchQuery}%`;
			queryBuilder.andWhere({
				$or: [
					{ gameVersion: { game: { title: { $ilike: searchPattern } } } },
					{ gameVersion: { game: { slug: { $ilike: searchPattern } } } },
					{ section: { name: { $ilike: searchPattern } } },
					{ section: { institution: { name: { $ilike: searchPattern } } } },
					{
						gameVersion: { game: { publisher: { name: { $ilike: searchPattern } } } },
					},
					{
						gameVersion: { game: { publisher: { slug: { $ilike: searchPattern } } } },
					},
				],
			});
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, undefined, 'game.title', 'ASC');
		const [listingList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { listingList, totalItemCount };
	}

}