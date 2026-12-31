import type { EntityManager } from '@mikro-orm/postgresql';

import type { InstructorListingCounts } from './get.instructor.portal.query';
import { latestLicenseSql } from './latest.license.sql';

export async function getListingCounts(entityManager: EntityManager, listingIdList: string[], now: Date) {
	const countByListingId = new Map<string, InstructorListingCounts>();
	if (!listingIdList.length) return countByListingId;
	const rowList = await entityManager.execute<(InstructorListingCounts & { id: string })[]>(`
		WITH latest AS (
			${latestLicenseSql}
		)
		SELECT listing.id, count(latest.id)::int AS "studentCount", count(progress.game_license_id)::int AS "reportingCount",
			EXISTS (SELECT 1 FROM section_game_grading_rule WHERE section_game_listing_id = listing.id) AS "hasGradingRule"
		FROM section_game_listing AS listing
		JOIN game_version AS version ON version.id = listing.game_version_id
		LEFT JOIN latest ON latest.listing_id = listing.id
		LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = latest.id
			AND (version.progress_structure->>'schemaVersion' IS NULL OR progress.schema_version = (version.progress_structure->>'schemaVersion')::int)
		WHERE listing.id IN (?)
		GROUP BY listing.id
	`, [listingIdList, now, now, listingIdList]);
	for (const row of rowList) countByListingId.set(row.id, row);
	return countByListingId;
}
