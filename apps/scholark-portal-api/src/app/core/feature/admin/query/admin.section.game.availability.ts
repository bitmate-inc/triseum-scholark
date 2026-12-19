export const adminSectionGameAvailabilityStates = ['draft', 'scheduled', 'live', 'closed', 'blocked'] as const;

export type AdminSectionGameAvailability = typeof adminSectionGameAvailabilityStates[number];

// Keep the game availability filters aligned with the order of the displayed states.
export const adminSectionGameAvailabilitySql = `CASE
	WHEN "sectionGameListing".end_at <= now() OR "sectionGameListing".license_end_at <= now() THEN 'closed'
	WHEN "sectionGameListing".published_at IS NULL THEN 'draft'
	WHEN "sectionGameListing".published_at > now() OR "sectionGameListing".start_at > now() THEN 'scheduled'
	WHEN game.published_at IS NULL OR game.published_at > now() OR
		"gameVersion".published_at IS NULL OR "gameVersion".published_at > now() OR
		NULLIF(TRIM("gameVersion".run_url), '') IS NULL OR
		"gameVersion".supported_until < (now() AT TIME ZONE 'UTC')::date THEN 'blocked'
	ELSE 'live'
END`;
