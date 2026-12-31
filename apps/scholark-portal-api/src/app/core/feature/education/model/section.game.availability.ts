import { getListingAvailability, listingAvailabilitySql } from '../../game/model/listing.availability';
import type { SectionGameListing } from './section.game.listing.entity';

export function getSectionListingAvailability(listing: SectionGameListing, now = new Date()) {
	return getListingAvailability(listing, now);
}

// Use one reference time for paging, counts and the finder availability filter.
export function sectionListingAvailabilityFilter(alias: string, now: Date) {
	const sql = `(${listingAvailabilitySql(alias)}) = 'live'`.replaceAll('now()', '?::timestamptz');
	return { sql, parameters: Array.from(sql.matchAll(/\?/g), () => now) };
}
