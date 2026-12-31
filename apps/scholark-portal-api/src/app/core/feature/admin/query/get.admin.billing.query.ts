import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import { GameAcquisition, GameAcquisitionMechanism } from '../../acquisition/model/game.acquisition.entity';
import { GameAcquisitionEvent } from '../../acquisition/model/game.acquisition.event.entity';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../../acquisition/model/game.payment.attempt.entity';
import {
	ASCII_CHARACTER_LIST,
	DIACRITIC_CHARACTER_LIST,
	normalizeCatalogSearchQuery,
} from '../../catalog/query/catalog.search';
import { GameLicense } from '../../game/model/game.license.entity';
import { adminOrderBy, type AdminSort } from './admin.directory.sort';

export type AdminLicenseStatus = 'active' | 'expired' | 'scheduled';

export interface GetAdminAcquisitionListQueryData {
	filterBy?: { mechanism?: GameAcquisitionMechanism; q?: string; userId?: string; gameId?: string };
	pagination?: PaginationDto;
	sort?: AdminSort<'acquisition'>;
}

export interface GetAdminPaymentAttemptListQueryData {
	filterBy?: { id?: string; q?: string; status?: GamePaymentAttemptStatus };
	pagination?: PaginationDto;
	sort?: AdminSort<'paymentAttempt'>;
}

export interface GetAdminLicenseListQueryData {
	filterBy?: { q?: string; status?: AdminLicenseStatus };
	pagination?: PaginationDto;
	sort?: AdminSort<'license'>;
}

@Injectable()
export class GetAdminAcquisitionListQuery {

	constructor(
		@InjectRepository(GameAcquisition)
		private readonly acquisitionRepository: EntityRepository<GameAcquisition>,
	) {}

	async execute(data: GetAdminAcquisitionListQueryData): Promise<{ acquisitionList: GameAcquisition[]; totalItemCount: number }> {
		const queryBuilder = this.acquisitionRepository.createQueryBuilder('acquisition');
		queryBuilder
			.leftJoinAndSelect('acquisition.user', 'user')
			.leftJoinAndSelect('acquisition.license', 'license')
			.leftJoinAndSelect('license.gameVersion', 'gameVersion')
			.leftJoinAndSelect('gameVersion.game', 'game')
			.leftJoinAndSelect('license.sectionGameListing', 'sourceListing')
			.leftJoinAndSelect('sourceListing.section', 'sourceSection')
			.leftJoinAndSelect('sourceSection.institution', 'sourceInstitution');

		if (data.filterBy?.userId) queryBuilder.andWhere({ user: data.filterBy.userId });
		if (data.filterBy?.gameId) queryBuilder.andWhere({ license: { gameVersion: { game: data.filterBy.gameId } } });

		if (data.filterBy?.mechanism) {
			queryBuilder.andWhere({ mechanism: data.filterBy.mechanism });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = ['"user"."email"', '"user"."first_name"', '"user"."last_name"', '"game"."title"'];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('acquisition', data.sort), 'acquisition.createdAt', 'DESC');

		const [acquisitionList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { acquisitionList, totalItemCount };
	}

	async executeOne(id: string): Promise<{ acquisition?: GameAcquisition; eventList: GameAcquisitionEvent[] }> {
		const entityManager = this.acquisitionRepository.getEntityManager();
		const acquisition = await entityManager.findOne(GameAcquisition, { id }, {
			populate: [
				'user',
				'license.gameVersion.game',
				'license.sectionGameListing.section.institution',
				'paymentAttempt',
				'codeRedemption.acquisitionCode',
			] as never,
		});
		if (!acquisition) {
			return { eventList: [] };
		}

		const eventList = await entityManager.find(
			GameAcquisitionEvent,
			{ acquisition: id },
			{ orderBy: { createdAt: 'ASC', id: 'ASC' }, populate: ['actorUser'] },
		);
		return { acquisition, eventList };
	}

}

@Injectable()
export class GetAdminPaymentAttemptListQuery {

	constructor(
		@InjectRepository(GamePaymentAttempt)
		private readonly paymentAttemptRepository: EntityRepository<GamePaymentAttempt>,
	) {}

	async execute(data: GetAdminPaymentAttemptListQueryData): Promise<{ paymentAttemptList: GamePaymentAttempt[]; acquisitionByAttemptId: Map<string, string>; totalItemCount: number }> {
		const queryBuilder = this.paymentAttemptRepository.createQueryBuilder('paymentAttempt');
		queryBuilder
			.leftJoinAndSelect('paymentAttempt.user', 'user')
			.leftJoinAndSelect('paymentAttempt.publicListing', 'publicListing')
			.leftJoinAndSelect('publicListing.gameVersion', 'publicGameVersion')
			.leftJoinAndSelect('publicGameVersion.game', 'publicGame')
			.leftJoinAndSelect('paymentAttempt.sectionGameListing', 'sectionGameListing')
			.leftJoinAndSelect('sectionGameListing.gameVersion', 'sectionGameListingVersion')
			.leftJoinAndSelect('sectionGameListingVersion.game', 'sectionGameListingTitle');

		if (data.filterBy?.id) queryBuilder.andWhere({ id: data.filterBy.id });

		if (data.filterBy?.status) {
			queryBuilder.andWhere({ status: data.filterBy.status });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = [
				'"user"."email"', '"user"."first_name"', '"user"."last_name"', '"publicGame"."title"',
				'"sectionGameListingTitle"."title"',
			];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('paymentAttempt', data.sort), 'paymentAttempt.createdAt', 'DESC');

		const [paymentAttemptList, totalItemCount] = await queryBuilder.getResultAndCount();
		const attemptIds = paymentAttemptList.map(({ id }) => id!);
		const acquisitions = attemptIds.length ? await this.paymentAttemptRepository.getEntityManager().find(
			GameAcquisition, { paymentAttempt: { $in: attemptIds } }, { fields: ['id', 'paymentAttempt'] },
		) : [];
		const acquisitionByAttemptId = new Map(acquisitions.map(({ id, paymentAttempt }) => [paymentAttempt!.id!, id!]));
		return { paymentAttemptList, acquisitionByAttemptId, totalItemCount };
	}

}

@Injectable()
export class GetAdminLicenseListQuery {

	constructor(
		@InjectRepository(GameLicense)
		private readonly licenseRepository: EntityRepository<GameLicense>,
	) {}

	async execute(data: GetAdminLicenseListQueryData): Promise<{ licenseList: GameLicense[]; totalItemCount: number }> {
		const queryBuilder = this.licenseRepository.createQueryBuilder('gameLicense');
		queryBuilder
			.leftJoinAndSelect('gameLicense.user', 'user')
			.leftJoinAndSelect('gameLicense.gameVersion', 'gameVersion')
			.leftJoinAndSelect('gameVersion.game', 'game');

		const now = new Date();
		if (data.filterBy?.status === 'active') {
			queryBuilder.andWhere('gameLicense.startAt <= ? and gameLicense.endAt > ?', [now, now]);
		} else if (data.filterBy?.status === 'scheduled') {
			queryBuilder.andWhere('gameLicense.startAt > ?', [now]);
		} else if (data.filterBy?.status === 'expired') {
			queryBuilder.andWhere('gameLicense.endAt <= ?', [now]);
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			const searchFields = ['"user"."email"', '"user"."first_name"', '"user"."last_name"', '"game"."title"'];
			const predicates = searchFields.map((field) =>
				`translate(lower(${field}), '${DIACRITIC_CHARACTER_LIST}', '${ASCII_CHARACTER_LIST}') like ?`,
			);
			queryBuilder.andWhere(`(${predicates.join(' or ')})`, searchFields.map(() => searchPattern));
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('license', data.sort), 'gameLicense.createdAt', 'DESC');

		const [licenseList, totalItemCount] = await queryBuilder.getResultAndCount();
		return { licenseList, totalItemCount };
	}

}
