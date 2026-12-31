import { listingAvailabilitySql } from '../../game/model/listing.availability';

export {
	listingAvailabilitySql as adminListingAvailabilitySql,
	type ListingAvailability as AdminSectionGameAvailability,
	listingAvailabilityStates as adminSectionGameAvailabilityStates,
	getListingAvailability as getAdminListingAvailability,
} from '../../game/model/listing.availability';

export const adminSectionGameAvailabilitySql = listingAvailabilitySql('"sectionGameListing"');
