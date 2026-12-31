// Assign the included allowance across the listing's lifetime before filtering report dates.
export function createAcquisitionRevenueCte(publisherScopeCte?: string): string {
	const listingScope = publisherScopeCte ? '(SELECT id FROM report_listings)' : undefined;
	return `
	WITH ${publisherScopeCte ?? ''}ranked_institution_acquisition AS (
		SELECT acquisition.license_id, acquisition.created_at, acquisition.price_currency,
			acquisition.section_game_listing_id,
			ROW_NUMBER() OVER (
				PARTITION BY COALESCE(terms.revision_of, terms.id), section.institution_id
				ORDER BY acquisition.created_at, acquisition.id
			) AS license_number
		FROM game_acquisition AS acquisition
		INNER JOIN section_game_listing AS terms ON terms.id = acquisition.section_game_listing_id
		INNER JOIN section ON section.id = terms.section_id
		WHERE acquisition.mechanism = 'institution_funded'
		${listingScope ? `AND COALESCE(terms.revision_of, terms.id) IN (
			SELECT COALESCE(family.revision_of, family.id)
			FROM section_game_listing AS family WHERE family.id IN ${listingScope}
		)` : ''}
	), acquisition_revenue AS (
		SELECT license.game_version_id, acquisition.section_game_listing_id, acquisition.created_at,
			acquisition.price_currency AS currency, acquisition.price_minor_unit_amount::bigint AS student_amount,
			0::bigint AS institution_amount, 1 AS paid_acquisition_count, 0 AS institution_license_count
		FROM game_acquisition AS acquisition
		INNER JOIN game_license AS license ON license.id = acquisition.license_id
		WHERE acquisition.mechanism = 'user_paid'
		${publisherScopeCte ? 'AND license.game_version_id IN (SELECT id FROM report_versions)' : ''}

		UNION ALL

		SELECT license.game_version_id, ranked.section_game_listing_id, ranked.created_at,
			COALESCE(listing.additional_license_price_currency, ranked.price_currency, 'USD'),
			0, CASE WHEN listing.designated_payor = 'institution' AND ranked.license_number > listing.included_license_quantity
				THEN COALESCE(
					(SELECT (price->>'additionalMinorUnits')::bigint
					 FROM jsonb_array_elements(listing.institution_price_history) AS price
					 WHERE ranked.created_at < (price->>'effectiveUntil')::timestamptz
					 ORDER BY price->>'effectiveUntil' LIMIT 1),
					listing.additional_license_price_minor_unit_amount, 0
				) ELSE 0 END,
			0, 1
		FROM ranked_institution_acquisition AS ranked
		INNER JOIN game_license AS license ON license.id = ranked.license_id
		LEFT JOIN section_game_listing AS listing ON listing.id = ranked.section_game_listing_id
		${listingScope ? `WHERE ranked.section_game_listing_id IN ${listingScope}` : ''}

		UNION ALL

		SELECT listing.game_version_id, listing.id, GREATEST(listing.start_at, listing.published_at),
			listing.included_license_price_currency, 0,
			COALESCE(
				(SELECT (price->>'includedMinorUnits')::bigint
				 FROM jsonb_array_elements(listing.institution_price_history) AS price
				 WHERE GREATEST(listing.start_at, listing.published_at) < (price->>'effectiveUntil')::timestamptz
				 ORDER BY price->>'effectiveUntil' LIMIT 1),
				listing.included_license_price_minor_unit_amount
			), 0, 0
		FROM section_game_listing AS listing
		WHERE listing.designated_payor = 'institution'
			AND NOT listing.institution_package_recorded
			AND listing.published_at IS NOT NULL
			AND GREATEST(listing.start_at, listing.published_at) <= now()
			AND GREATEST(listing.start_at, listing.published_at) < listing.end_at
			AND listing.included_license_price_minor_unit_amount IS NOT NULL
		${listingScope ? `AND listing.id IN ${listingScope}` : ''}
	)
	`;
}

export const acquisitionRevenueCte = createAcquisitionRevenueCte();
