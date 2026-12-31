import { Link } from 'react-router-dom';

import type { AdminListingAvailability, ListingAvailabilityState } from '../lib/admin-api';
import { useAdminNavigation } from '../lib/admin-navigation';

export const availabilityLabels: Record<ListingAvailabilityState, string> = {
	draft: 'Awaiting publication',
	scheduled: 'Opens later',
	live: 'Available',
	closed: 'Closed',
	blocked: 'Blocked',
};

const reasons: Record<string, string> = {
	listing_ended: 'Listing window ended',
	license_cutoff: 'License cutoff passed',
	listing_disabled: 'Listing disabled',
	game_unpublished: 'Game publication pending',
	version_unpublished: 'Version publication pending',
	runtime_missing: 'Browser runtime missing',
	customization_unpublished: 'Customization unpublished',
	support_ended: 'Version support ended',
};

export function ListingAvailability({ availability, gameId, versionId, listingPath }: {
	availability?: AdminListingAvailability;
	gameId: string;
	versionId: string;
	listingPath?: string;
}) {
	const { fromHere } = useAdminNavigation();
	if (!availability) return <span className="education-muted">Unknown</span>;
	const { state, reason } = availability;
	const explanation = reason && reasons[reason];
	const versionPath = `/games/${gameId}?tab=versions#game-version-${versionId}`;
	const path = reason === 'game_unpublished' ? `/games/${gameId}`
		: reason === 'listing_disabled' || state === 'closed' ? listingPath : versionPath;
	return <div className="listing-availability">
		<span className={`game-availability-state state-${state}`}>{availabilityLabels[state]}</span>
		{explanation && <small>{path ? <Link state={fromHere} to={path}>{explanation}</Link> : explanation}</small>}
	</div>;
}
