import { raw } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityManager, EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { OrderByDto, PaginationDto } from '../../../../../lib/entity/query/query.dto';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery,
} from '../../catalog/query/catalog.search';
import { SectionGameListing, type SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { getListingAcquisitionCodePage, getListingAcquisitionCodes } from '../../education/query/get.listing.acquisition.codes';
import { GameLicense } from '../../game/model/game.license.entity';
import type { User } from '../../user/model/user.entity';
import { type AdminListingState, adminListingStateFilter } from './admin.listing.state';
import { type AdminSectionGameAvailability, adminSectionGameAvailabilitySql } from './admin.section.game.availability';

const sectionGameOrderBy = {
	'start-desc': { 'sectionGameListing.startAt': 'desc' },
	'start-asc': { 'sectionGameListing.startAt': 'asc' },
	'end-asc': { 'sectionGameListing.endAt': 'asc' },
	'end-desc': { 'sectionGameListing.endAt': 'desc' },
	'game-asc': { 'game.title': 'asc' },
	'game-desc': { 'game.title': 'desc' },
	'institution-asc': { 'institution.name': 'asc', 'section.name': 'asc' },
	'section-asc': { 'section.name': 'asc' },
	'section-desc': { 'section.name': 'desc' },
	'institution-desc': { 'institution.name': 'desc', 'section.name': 'asc' },
} satisfies Record<string, OrderByDto>;

export type AdminSectionGameSort = keyof typeof sectionGameOrderBy | 'price-asc' | 'price-desc';
export const adminSectionGameSorts = [...Object.keys(sectionGameOrderBy), 'price-asc', 'price-desc'];

export interface GetAdminSectionGameListingListQueryData {
	filterBy?: {
		state?: AdminListingState;
		openWindow?: boolean;
		availability?: AdminSectionGameAvailability;
		designatedPayor?: SectionGameListingDesignatedPayor;
		pricing?: 'complete' | 'missing';
		sectionId?: string;
		courseId?: string;
		gameId?: string;
		gameVersionId?: string;
		institutionId?: string;
		q?: string;
	};
	pagination?: PaginationDto;
	sort?: AdminSectionGameSort;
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
		if (data.filterBy?.courseId) {
			queryBuilder.andWhere({ course: data.filterBy.courseId });
		}
		if (data.filterBy?.gameId) {
			queryBuilder.andWhere({ gameVersion: { game: data.filterBy.gameId } });
		}

		if (data.filterBy?.gameVersionId) queryBuilder.andWhere({ gameVersion: data.filterBy.gameVersionId });
		if (data.filterBy?.designatedPayor) queryBuilder.andWhere({ designatedPayor: data.filterBy.designatedPayor });
		if (data.filterBy?.state) queryBuilder.andWhere(adminListingStateFilter(data.filterBy.state));
		if (data.filterBy?.openWindow) {
			queryBuilder.andWhere(`(${adminSectionGameAvailabilitySql}) <> 'closed'`);
		}
		if (data.filterBy?.availability) {
			queryBuilder.andWhere(`(${adminSectionGameAvailabilitySql}) = ?`, [data.filterBy.availability]);
		}
		if (data.filterBy?.pricing) {
			queryBuilder.andWhere(`(CASE WHEN "sectionGameListing".designated_payor = 'student'
				THEN "sectionGameListing".price_minor_unit_amount IS NOT NULL
				ELSE "sectionGameListing".included_license_quantity IS NOT NULL
					AND "sectionGameListing".included_license_price_minor_unit_amount IS NOT NULL
					AND "sectionGameListing".additional_license_price_minor_unit_amount IS NOT NULL
				END) = ?`, [data.filterBy.pricing === 'complete']);
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = ['section.name', 'section.code', 'section.slug', 'institution.name', 'institution.slug', 'game.title', 'game.slug'];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		const sort = data.sort ?? 'start-desc';
		if (sort === 'price-asc' || sort === 'price-desc') {
			const price = raw(`case when "sectionGameListing".designated_payor = 'student'
				then "sectionGameListing".price_minor_unit_amount else "sectionGameListing".included_license_price_minor_unit_amount end`);
			addOrderBy(queryBuilder, { [price]: sort === 'price-asc' ? 'asc' : 'desc' });
		} else {
			addOrderBy(queryBuilder, sectionGameOrderBy[sort]);
		}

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

	getAcquisitionCodes(listingId: string) {
		return getListingAcquisitionCodes(this.entityManager, listingId);
	}

	getAcquisitionCodePage(listingId: string, query: string, offset: number, limit: number) {
		return getListingAcquisitionCodePage(this.entityManager, listingId, query, offset, limit);
	}

	async getUserList(listingId: string) {
		return (await this.getLicensePage(listingId, '')).userList;
	}

	async getLicensePage(listingId: string, query: string, offset?: number, limit?: number) {
		const qb = this.entityManager.createQueryBuilder(GameLicense, 'license')
			.leftJoinAndSelect('license.user', 'user')
			.where({ sectionGameListing: listingId })
			.orderBy({ 'user.email': 'ASC', endAt: 'DESC', id: 'ASC' });
		if (query.trim()) {
			const pattern = `%${query.trim()}%`;
			qb.andWhere({ [raw(() => `concat_ws(' ', "user".first_name, "user".last_name, "user".email)`)]: { $ilike: pattern } });
		}
		if (limit !== undefined) qb.limit(limit, offset);
		const [licenses, totalItemCount] = await qb.getResultAndCount();
		const userList = licenses.map((license) => ({
			id: license.user.id!,
			email: license.user.email,
			firstName: license.user.firstName,
			lastName: license.user.lastName,
			licenseId: license.id!,
			licenseStartAt: license.startAt,
			licenseEndAt: license.endAt,
		}));
		return { userList, totalItemCount };
	}

	getSectionUserList(sectionId: string): Promise<Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>[]> {
		return this.findLicenseUsers({ section: sectionId });
	}

	private async findLicenseUsers(listing: { id: string } | { section: string }): Promise<Pick<User, 'id' | 'email' | 'firstName' | 'lastName'>[]> {
		const licenseList = await this.entityManager.find(
			GameLicense,
			{ sectionGameListing: listing },
			{ fields: ['id', 'user.id', 'user.email', 'user.firstName', 'user.lastName'], populate: ['user'], orderBy: { user: { email: 'ASC' } } },
		);
		return [...new Map(licenseList.map(({ user }) => [user.id, user])).values()];
	}

}
