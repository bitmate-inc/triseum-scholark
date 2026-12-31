// Active licenses take precedence, followed by scheduled and expired licenses.
export const latestLicenseSql = `
	SELECT DISTINCT ON (section_game_listing_id, user_id)
		id, section_game_listing_id AS listing_id, user_id
	FROM game_license
	WHERE section_game_listing_id IN (?)
	ORDER BY section_game_listing_id, user_id, CASE WHEN start_at > ? THEN 1 WHEN end_at > ? THEN 2 ELSE 0 END DESC,
		start_at DESC, end_at DESC, created_at DESC, id DESC
`;
