import type { EntityManager } from '@mikro-orm/postgresql';

import type { InstructorRosterOptions } from './get.instructor.portal.query';

export async function getInstructorRosterPage(entityManager: EntityManager, sectionId: string, sectionGameListingIdList: string[], options: InstructorRosterOptions, now: Date) {
	const rosterListingIdList = options.listingId
		? sectionGameListingIdList.filter((id) => id === options.listingId)
		: sectionGameListingIdList;
	const offset = options.offset ?? 0;
	return rosterListingIdList.length === 0 ? [] : await entityManager.execute<{
		id: string | null;
		listing_id: string;
		total: number;
	}[]>(`
		WITH ranked AS (
			SELECT id, section_game_listing_id AS listing_id, user_id, start_at, end_at, created_at,
				CASE WHEN start_at > ? THEN 1 WHEN end_at > ? THEN 2 ELSE 0 END AS status_order
			FROM game_license
			WHERE section_game_listing_id IN (
				SELECT id FROM section_game_listing WHERE section_id = ?
					AND (?::uuid IS NULL OR id = ?::uuid)
			)
		), latest AS (
			SELECT DISTINCT ON (listing_id, user_id) *
			FROM ranked
			ORDER BY listing_id, user_id, status_order DESC, start_at DESC, end_at DESC, created_at DESC, id DESC
		), numbered AS (
			SELECT latest.id, listing_id,
				row_number() OVER (PARTITION BY listing_id ORDER BY lower(account.last_name) NULLS LAST,
					lower(account.first_name) NULLS LAST, lower(account.email), latest.id) AS position,
				count(*) OVER (PARTITION BY listing_id) AS total
			FROM latest
			JOIN user_account AS account ON account.id = latest.user_id
			LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = latest.id
			CROSS JOIN LATERAL (
				SELECT CASE WHEN jsonb_typeof(progress.content #> '{summary,completionPercent}') = 'number'
					THEN (progress.content #>> '{summary,completionPercent}')::numeric END AS completion
			) AS metric
			WHERE strpos(lower(concat_ws(' ', account.first_name, account.last_name, account.email)), lower(?)) > 0
				AND CASE ? WHEN 'unreported' THEN metric.completion IS NULL
					WHEN 'incomplete' THEN metric.completion < 100
					WHEN 'complete' THEN metric.completion >= 100 ELSE true END
		)
		SELECT CASE WHEN position > ? AND position <= ? THEN id END AS id, listing_id, total
		FROM numbered WHERE position = 1 OR (position > ? AND position <= ?) ORDER BY listing_id, position
	`, [now, now, sectionId, options.listingId ?? null, options.listingId ?? null,
		options.search?.trim() ?? '', options.progress ?? 'all', offset, offset + 50, offset, offset + 50]);
}
