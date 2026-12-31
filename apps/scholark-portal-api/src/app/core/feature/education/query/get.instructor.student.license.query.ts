import type { EntityManager } from '@mikro-orm/postgresql';

import { latestLicenseSql } from './latest.license.sql';

export async function getInstructorStudentLicense(
	entityManager: EntityManager, listingId: string, studentId: string, now: Date,
): Promise<{ id: string; listing_id: string; total: number }[]> {
	return entityManager.execute(`
		WITH latest AS (
			${latestLicenseSql}
		)
		SELECT id, listing_id, 1 AS total FROM latest WHERE user_id = ?
		LIMIT 1
	`, [[listingId], now, now, studentId]);
}
