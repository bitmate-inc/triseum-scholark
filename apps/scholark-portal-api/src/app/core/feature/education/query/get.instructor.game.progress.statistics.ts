import type { EntityManager } from '@mikro-orm/postgresql';

import type { SectionGameListing } from '../model/section.game.listing.entity';

export async function getInstructorGameProgressStatistics(entityManager: EntityManager, listing: SectionGameListing) {
	const rows = await entityManager.execute<{ student_count: string; reporting_count: string; level_counts: Record<string, number> | null }[]>(`
		WITH roster AS (
			SELECT DISTINCT ON (user_id) id
			FROM game_license
			WHERE section_game_listing_id = ?
			ORDER BY user_id, CASE WHEN start_at > now() THEN 1 WHEN end_at > now() THEN 2 ELSE 0 END DESC,
				start_at DESC, end_at DESC, created_at DESC, id DESC
		), progress AS (
			SELECT snapshot.game_license_id, snapshot.content
			FROM game_progress_snapshot AS snapshot
			JOIN roster ON roster.id = snapshot.game_license_id
			WHERE (?::integer IS NULL OR snapshot.schema_version = ?::integer)
		), completed_levels AS (
			SELECT level.value->>'sectionIndex' AS section_index, count(DISTINCT progress.game_license_id) AS completed_count
			FROM progress
			CROSS JOIN LATERAL jsonb_array_elements(
				CASE WHEN jsonb_typeof(progress.content->'sectionList') = 'array'
					THEN progress.content->'sectionList' ELSE '[]'::jsonb END
			) AS level
			WHERE level.value->'completed' = 'true'::jsonb AND level.value->>'sectionIndex' IS NOT NULL
			GROUP BY level.value->>'sectionIndex'
		)
		SELECT (SELECT count(*) FROM roster) AS student_count,
			(SELECT count(*) FROM progress) AS reporting_count,
			(SELECT jsonb_object_agg(section_index, completed_count) FROM completed_levels) AS level_counts
	`, [listing.id, listing.gameVersion.progressStructure?.schemaVersion ?? null, listing.gameVersion.progressStructure?.schemaVersion ?? null]);
	const counts = rows[0]!;
	return {
		studentCount: Number(counts.student_count),
		reportingCount: Number(counts.reporting_count),
		levels: (listing.gameVersion.progressStructure?.sectionList ?? []).map(({ sectionIndex, label }) => ({
			sectionIndex, label, completedCount: counts.level_counts?.[sectionIndex] ?? 0,
		})),
	};
}
