import { raw } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';

import { AcquisitionCode } from '../model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../model/acquisition.code.redemption.entity';
import { decryptAcquisitionCode } from '../model/acquisition.code.util';

export async function getListingAcquisitionCodes(entityManager: EntityManager, listingId: string, activeOnly = false) {
	const codeList = await entityManager.find(AcquisitionCode, {
		sectionGameListing: listingId,
		...(activeOnly && { expiresAt: { $gt: new Date() }, revokedAt: null, recipientEmailDigest: null }),
	}, { orderBy: { createdAt: 'DESC' } });
	return formatListingAcquisitionCodes(entityManager, codeList, !activeOnly);
}

export async function getListingAcquisitionCodePage(entityManager: EntityManager, listingId: string, query: string, offset: number, limit: number) {
	const codeSuffix = query.trim().replace(/[\s-]/g, '').slice(-4).toLowerCase();
	const [codes, totalItemCount] = await entityManager.findAndCount(AcquisitionCode, {
		sectionGameListing: listingId,
		...(codeSuffix && { codeSuffix: { $ilike: `%${codeSuffix}%` } }),
	}, { orderBy: { createdAt: 'DESC', id: 'DESC' }, offset, limit });
	return { acquisitionCodeList: await formatListingAcquisitionCodes(entityManager, codes, true), totalItemCount };
}

async function formatListingAcquisitionCodes(entityManager: EntityManager, codeList: AcquisitionCode[], includeInvitations: boolean) {
	const usage = codeList.length ? await entityManager.createQueryBuilder(AcquisitionCodeRedemption, 'redemption')
		.select(['acquisitionCode', raw('count(*) as used_count')])
		.where({ acquisitionCode: { $in: codeList } }).groupBy('acquisitionCode')
		.execute<{ acquisition_code_id: string; used_count: string }[]>('all', false) : [];
	const counts = new Map(usage.map((row) => [row.acquisition_code_id, Number(row.used_count)]));
	return codeList.map((code) => ({
		id: code.id!,
		code: decryptAcquisitionCode(code.encryptedCode),
		codeSuffix: code.codeSuffix,
		...(includeInvitations && { isEmailInvitation: Boolean(code.recipientEmailDigest) }),
		expiresAt: code.expiresAt,
		revokedAt: code.revokedAt,
		usedCount: counts.get(code.id!) ?? 0,
	}));
}
