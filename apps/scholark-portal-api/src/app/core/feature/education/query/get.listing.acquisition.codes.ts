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
	const usage = codeList.length ? await entityManager.createQueryBuilder(AcquisitionCodeRedemption, 'redemption')
		.select(['acquisitionCode', raw('count(*) as used_count')])
		.where({ acquisitionCode: { $in: codeList } }).groupBy('acquisitionCode')
		.execute<{ acquisition_code_id: string; used_count: string }[]>('all', false) : [];
	const counts = new Map(usage.map((row) => [row.acquisition_code_id, Number(row.used_count)]));
	return codeList.map((code) => ({
		id: code.id!,
		code: decryptAcquisitionCode(code.encryptedCode),
		codeSuffix: code.codeSuffix,
		...(!activeOnly && { isEmailInvitation: Boolean(code.recipientEmailDigest) }),
		expiresAt: code.expiresAt,
		revokedAt: code.revokedAt,
		usedCount: counts.get(code.id!) ?? 0,
	}));
}
