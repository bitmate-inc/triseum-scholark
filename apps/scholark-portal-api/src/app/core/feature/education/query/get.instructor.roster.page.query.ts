import type { EntityManager } from '@mikro-orm/postgresql';

import type { InstructorRosterOptions } from './get.instructor.portal.query';
import { progressProjectionSql } from './get.progress.snapshots';
import { latestLicenseSql } from './latest.license.sql';

function rosterSort(options: InstructorRosterOptions) {
	const direction = options.sortDirection === 'asc' ? 'ASC' : options.sortDirection === 'desc' ? 'DESC' : undefined;
	switch (options.sortBy) {
		case 'progress': return `metric.completion ${direction ?? 'DESC'} NULLS LAST`;
		case 'lastReport': return `progress.updated_at ${direction ?? 'DESC'} NULLS LAST`;
		default: return ['last_name', 'first_name', 'email'].map((field) =>
			`lower(account.${field}) ${direction ?? 'ASC'} NULLS LAST`,
		).join(', ');
	}
}

export async function getInstructorRosterPage(entityManager: EntityManager, sectionGameListingIdList: string[], options: InstructorRosterOptions, now: Date) {
	const rosterListingIdList = options.listingId
		? sectionGameListingIdList.filter((id) => id === options.listingId)
		: sectionGameListingIdList;
	const offset = options.offset ?? 0;
	const sort = rosterSort(options);
	return rosterListingIdList.length === 0 ? [] : await entityManager.execute<{
		id: string | null;
		listing_id: string;
		total: number;
	}[]>(`
		WITH latest AS (
			${latestLicenseSql}
		), numbered AS (
			SELECT latest.id, listing_id,
				row_number() OVER (PARTITION BY listing_id ORDER BY ${sort}, latest.id ASC) AS position,
				count(*) OVER (PARTITION BY listing_id) AS total
			FROM latest
			JOIN user_account AS account ON account.id = latest.user_id
			JOIN section_game_listing AS listing ON listing.id = latest.listing_id
			JOIN game_version AS version ON version.id = listing.game_version_id
			LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = latest.id
			${progressProjectionSql}
			WHERE strpos(lower(concat_ws(' ', account.first_name, account.last_name, account.email)), lower(?)) > 0
				AND (? = 'all' OR projection.state = ?)
		)
		SELECT CASE WHEN position > ? AND position <= ? THEN id END AS id, listing_id, total
		FROM numbered WHERE position = 1 OR (position > ? AND position <= ?) ORDER BY listing_id, position
	`, [rosterListingIdList, now, now,
		options.search?.trim() ?? '', options.progress ?? 'all', options.progress ?? 'all', offset, offset + 50, offset, offset + 50]);
}
