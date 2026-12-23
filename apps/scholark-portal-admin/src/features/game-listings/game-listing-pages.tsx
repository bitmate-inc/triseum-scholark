import { Button } from '@repo/ui/button';
import {
	RefreshCw,
	Search,
	Tags
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { adminTablePageSizes, AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import { availabilityLabels,ListingAvailability } from '../../components/listing-availability';
import { type AdminGameListingListResponse, getAdminGameListingList } from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { listingFilterOptions } from '../../lib/listing-filters';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function GameListingListPage() {
	const { params, update, offset: requestedOffset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const legacySectionList = ['section', 'institution'].includes(params.get('type') ?? '');
	const search = params.get('q') ?? '';
	const listingState = params.get('state') ?? '';
	const availability = params.get('availability') ?? '';
	const openWindow = params.get('openWindow') ?? '';
	const limit = adminTablePageSizes.find((size) => size === Number(params.get('limit'))) ?? adminTablePageSizes[0];
	const offset = Math.floor(requestedOffset / limit) * limit;
	const query = useDebouncedSearch(search);
	const pendingSearch = query !== search.trim();
	const [reload, setReload] = useState(0);
	const [result, setResult] = useState<AdminListPage<AdminGameListingListResponse>>();
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (legacySectionList || pendingSearch) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		void getAdminGameListingList('public', query, offset, controller.signal, listingState, limit, { availability, openWindow })
			.then((value) => { if (!controller.signal.aborted) setResult({ ...value, offset, limit }); })
			.catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Public listings could not be loaded.'); })
			.finally(() => { if (!controller.signal.aborted) setLoading(false); });
		return () => controller.abort();
	}, [availability, legacySectionList, limit, listingState, offset, openWindow, pendingSearch, query, reload]);

	if (legacySectionList) {
		const next = new URLSearchParams(params);
		next.delete('type');
		return <Navigate replace to={`/section-game-listings?${next}`}/>;
	}

	const isLoading = loading || pendingSearch;
	const activeFilters = [listingState, availability, openWindow].filter(Boolean).length;
	const refresh = () => setReload((value) => value + 1);
	return <section className="page-content public-listings-page" aria-labelledby="page-title">
		<AdminPageHeading title="Public listings" description="Find public offers and manage them from the game’s Availability tab.">
			<Button onClick={refresh} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search public listings" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search games or publishers" type="search" value={search}/>
			</label>
			<AdminSecondaryFilters count={activeFilters}>
				<label className="status-filter">Listing state<select onChange={(event) => update({ state: event.target.value, offset: '' })} value={listingState}>
					{listingFilterOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
				</select></label>
				<label className="status-filter">Availability<select onChange={(event) => update({ availability: event.target.value, offset: '' })} value={availability}>
					<option value="">Any availability</option>
					{Object.entries(availabilityLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
				</select></label>
				{openWindow && <Button onClick={() => update({ openWindow: '', offset: '' })} size="sm" type="button" variant="outline">Open or upcoming windows ×</Button>}
			</AdminSecondaryFilters>
			{(search || activeFilters > 0) && <Button onClick={() => update({ q: '', state: '', availability: '', openWindow: '', offset: '' })} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		<div className="table-frame">
			<AdminListStatus loading={isLoading} rowCount={result?.listingList.length} label="public listings" error={error} onRetry={refresh}/>
			{!isLoading && !error && !result?.listingList.length && <div className="empty-state"><div className="empty-mark"><Tags aria-hidden="true" size={20}/></div><strong>No matching public listings</strong></div>}
			{result && result.listingList.length > 0 && <EducationTable label="Public listings" records={result.listingList} getId={(listing) => listing.id} columns={[
				{
					label: 'Game', cell: (listing) => <div className="admin-cell-stack">
						<Link className="education-record-link" state={fromHere} to={listingPath(listing.game.id, listing.id)}>{listing.game.title}</Link>
						<Link state={fromHere} to={`/publishers/${listing.publisher.id}`}>{listing.publisher.name}</Link>
					</div>
				},
				{ label: 'Version', cell: (listing) => listing.gameVersion.publisherVersion + gameVersionSupportSuffix(listing.gameVersion) },
				{
					label: 'Price', cell: (listing) => listing.priceGroupList?.length ? listing.priceGroupList.map(({ id, price, languageList }) => <div key={id}>
						{new Intl.NumberFormat(undefined, { style: 'currency', currency: price.currency }).format(price.minorUnitAmount / 100)} · {languageList.join(', ')}
					</div>) : 'No pricing'
				},
				{ label: 'Publication', cell: ({ publishedAt }) => !publishedAt ? 'Draft' : `${Date.parse(publishedAt) > Date.now() ? 'Scheduled' : 'Published'} ${dateFormat.format(new Date(publishedAt))}` },
				{
					label: 'Availability', cell: (listing) => <div className="admin-cell-stack">
						<ListingAvailability availability={listing.availability} gameId={listing.game.id} versionId={listing.gameVersion.id} listingPath={listingPath(listing.game.id, listing.id)}/>
						{listing.startAt && <small>Starts {dateFormat.format(new Date(listing.startAt))}</small>}
						{listing.endAt && <small>Ends {dateFormat.format(new Date(listing.endAt))}</small>}
					</div>
				},
			]}/>}
		</div>
		{result && (result.totalItemCount > 0 || result.offset > 0) && <AdminTablePagination offset={result.offset} limit={result.limit} requestedLimit={limit}
			total={result.totalItemCount} onOffset={(value) => update({ offset: value ? String(value) : '' })}
			onLimit={(value) => update({ limit: String(value), offset: '' })} loading={isLoading || Boolean(error)}/>}
	</section>;
}

function listingPath(gameId: string, listingId: string): string {
	return `/games/${gameId}?tab=availability&kind=public#public-listing-${listingId}`;
}
