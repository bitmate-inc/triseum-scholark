import { getListingAvailability, listingAvailabilitySql } from '../../game/model/listing.availability';
import type { SectionGameListing } from './section.game.listing.entity';

export function getSectionListingAvailability(listing: SectionGameListing, now = new Date(), includePreviousInviteTerms = false) {
	return getListingAvailability(listing, now, includePreviousInviteTerms);
}

// Use one reference time for paging, counts and the finder availability filter.
export function sectionListingAvailabilityFilter(alias: string, now: Date, includePreviousInviteTerms = false) {
	const availability = listingAvailabilitySql(alias, false, includePreviousInviteTerms);
	const sql = `(${availability}) = 'live'`.replaceAll('now()', '?::timestamptz');
	return { sql, parameters: Array.from(sql.matchAll(/\?/g), () => now) };
}
