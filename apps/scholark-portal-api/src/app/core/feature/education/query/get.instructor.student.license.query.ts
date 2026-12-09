import type { EntityManager } from '@mikro-orm/postgresql';

export async function getInstructorStudentLicense(
	entityManager: EntityManager, listingId: string, studentId: string, now: Date,
): Promise<{ id: string; listing_id: string; total: number }[]> {
	return entityManager.execute(`
		SELECT id, section_game_listing_id AS listing_id, 1 AS total
		FROM game_license
		WHERE section_game_listing_id = ? AND user_id = ?
		ORDER BY CASE WHEN start_at > ? THEN 1 WHEN end_at > ? THEN 2 ELSE 0 END DESC,
			start_at DESC, end_at DESC, created_at DESC, id DESC
		LIMIT 1
	`, [listingId, studentId, now, now]);
}
