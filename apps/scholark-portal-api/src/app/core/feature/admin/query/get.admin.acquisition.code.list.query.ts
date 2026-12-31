import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import { GameAcquisitionEvent } from '../../acquisition/model/game.acquisition.event.entity';
import { AcquisitionCode } from '../../education/model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../../education/model/acquisition.code.redemption.entity';
import { adminOrderBy, type AdminSort } from './admin.directory.sort';

export const adminAcquisitionCodeStatuses = ['active', 'expired', 'revoked', 'used'] as const;

export interface GetAdminAcquisitionCodeListQueryData {
	filterBy?: { id?: string | string[]; institutionId?: string; q?: string; status?: typeof adminAcquisitionCodeStatuses[number] };
	history?: { redemptionOffset: number; eventOffset: number };
	pagination?: PaginationDto;
	sort?: AdminSort<'acquisitionCode'>;
}

export class GetAdminAcquisitionCodeListQueryResult {

	acquisitionCodeList!: AcquisitionCode[];
	redemptionCountByCodeId!: Map<string, number>;
	eventCountByCodeId!: Map<string, number>;
	redemptionListByCodeId!: Map<string, AcquisitionCodeRedemption[]>;
	eventListByCodeId!: Map<string, GameAcquisitionEvent[]>;
	totalItemCount!: number;

}

@Injectable()
export class GetAdminAcquisitionCodeListQuery {

	constructor(
		@InjectRepository(AcquisitionCode)
		private readonly acquisitionCodeRepository: EntityRepository<AcquisitionCode>,
		@InjectRepository(AcquisitionCodeRedemption)
		private readonly redemptionRepository: EntityRepository<AcquisitionCodeRedemption>,
	) {}

	async execute(data: GetAdminAcquisitionCodeListQueryData): Promise<GetAdminAcquisitionCodeListQueryResult> {
		const queryBuilder = this.acquisitionCodeRepository.createQueryBuilder('acquisitionCode');
		queryBuilder
			.leftJoinAndSelect('acquisitionCode.sectionGameListing', 'sectionGameListing')
			.leftJoinAndSelect('sectionGameListing.section', 'section')
			.leftJoinAndSelect('section.institution', 'institution')
			.leftJoinAndSelect('sectionGameListing.gameVersion', 'gameVersion')
			.leftJoinAndSelect('gameVersion.game', 'game');

		if (data.filterBy?.id) {
			queryBuilder.andWhere({ id: data.filterBy.id });
		}
		if (data.filterBy?.institutionId) {
			queryBuilder.andWhere({ sectionGameListing: { section: { institution: data.filterBy.institutionId } } });
		}

		const now = new Date();
		const status = data.filterBy?.status;
		if (status) {
			const used = `"acquisitionCode".recipient_email_digest IS NOT NULL AND EXISTS (
				SELECT 1 FROM acquisition_code_redemption AS redemption WHERE redemption.acquisition_code_id = "acquisitionCode".id
			)`;
			queryBuilder.andWhere(status === 'used' ? used : `NOT (${used})`);
			if (status === 'revoked') queryBuilder.andWhere({ revokedAt: { $ne: null } });
			if (status === 'active') queryBuilder.andWhere({ revokedAt: null, expiresAt: { $gt: now } });
			if (status === 'expired') queryBuilder.andWhere({ revokedAt: null, expiresAt: { $lte: now } });
		}

		const searchQuery = data.filterBy?.q?.trim();
		if (searchQuery) {
			const searchPattern = `%${searchQuery.toLowerCase()}%`;
			const normalizedCodeQuery = searchQuery.replace(/[\s-]/g, '').toLowerCase();
			const codeSuffixPattern = `%${normalizedCodeQuery.slice(-4)}%`;
			queryBuilder.andWhere(
				'(lower("acquisitionCode"."code_suffix") like ? or lower("game"."title") like ? or lower("section"."name") like ? or lower("institution"."name") like ?)',
				[codeSuffixPattern, searchPattern, searchPattern, searchPattern],
			);
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, adminOrderBy('acquisitionCode', data.sort), 'acquisitionCode.createdAt', 'DESC');
		const [acquisitionCodeList, totalItemCount] = await queryBuilder.getResultAndCount();
		const codeIdList = acquisitionCodeList.map(({ id }) => id!);
		const redemptionCountByCodeId = new Map<string, number>();
		const eventCountByCodeId = new Map<string, number>();
		const redemptionListByCodeId = new Map<string, AcquisitionCodeRedemption[]>();
		const eventListByCodeId = new Map<string, GameAcquisitionEvent[]>();
		const result = { acquisitionCodeList, redemptionCountByCodeId, eventCountByCodeId, redemptionListByCodeId, eventListByCodeId, totalItemCount };
		if (!codeIdList.length) return result;

		const em = this.acquisitionCodeRepository.getEntityManager();
		const rowList = await em.execute<{
			id: string; redemption_count: number; event_count: number; latest_redemption_id: string | null;
		}[]>(`
			SELECT code.id,
				(SELECT count(*)::int FROM acquisition_code_redemption WHERE acquisition_code_id = code.id) AS redemption_count,
				(SELECT count(*)::int FROM game_acquisition_event WHERE acquisition_code_id = code.id) AS event_count,
				(SELECT id FROM acquisition_code_redemption WHERE acquisition_code_id = code.id
					ORDER BY redeemed_at DESC, id DESC LIMIT 1) AS latest_redemption_id
			FROM acquisition_code AS code WHERE code.id IN (?)
		`, [codeIdList]);
		for (const row of rowList) {
			redemptionCountByCodeId.set(row.id, row.redemption_count);
			eventCountByCodeId.set(row.id, row.event_count);
		}

		const codeId = codeIdList[0]!;
		if (data.history && codeIdList.length === 1) {
			const [redemptionList, eventList] = await Promise.all([
				this.redemptionRepository.find({ acquisitionCode: codeId }, {
					orderBy: { redeemedAt: 'DESC', id: 'DESC' }, populate: ['redeemedBy'],
					limit: 50, offset: data.history.redemptionOffset,
				}),
				em.find(GameAcquisitionEvent, { acquisitionCode: codeId }, {
					orderBy: { createdAt: 'ASC', id: 'ASC' }, populate: ['actorUser'],
					limit: 50, offset: data.history.eventOffset,
				}),
			]);
			redemptionListByCodeId.set(codeId, redemptionList);
			eventListByCodeId.set(codeId, eventList);
		} else {
			// Keep the most recent redeemer as a bounded preview for existing clients.
			const idList = rowList.flatMap((row) => row.latest_redemption_id ? [row.latest_redemption_id] : []);
			const previewList = idList.length
				? await this.redemptionRepository.find({ id: { $in: idList } }, { populate: ['redeemedBy'] })
				: [];
			for (const redemption of previewList) {
				redemptionListByCodeId.set(redemption.acquisitionCode.id!, [redemption]);
			}
		}

		return result;
	}

}
