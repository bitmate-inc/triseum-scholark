import { Button } from '@repo/ui/button';
import {
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	RefreshCw,
	Search,
	Tags,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import {
	type AdminGameListing,
	type AdminGameListingListResponse,
	getAdminGameListingList,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { listingFilterOptions } from '../../lib/listing-filters';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function publicationLabel(publishedAt?: string): string {
	if (!publishedAt) {
		return 'Unpublished';
	}
	const publicationDate = new Date(publishedAt);
	return publicationDate.getTime() > Date.now() ? `Scheduled ${dateFormat.format(publicationDate)}` : `Published ${dateFormat.format(publicationDate)}`;
}

function publicationState(publishedAt?: string): string {
	if (!publishedAt) {
		return 'unpublished';
	}
	return new Date(publishedAt).getTime() > Date.now() ? 'scheduled' : 'published';
}

function formatPrice(price?: { currency: string; minorUnitAmount: number }): string {
	if (!price) {
		return 'No student price';
	}
	return new Intl.NumberFormat(undefined, {
		currency: price.currency,
		style: 'currency',
	}).format(price.minorUnitAmount / 100);
}

export function GameListingListPage() {
	const { params, update, offset } = useAdminFilters();
	const legacySectionList = ['section', 'institution'].includes(params.get('type') ?? '');
	const search = params.get('q') ?? '';
	const listingState = params.get('state') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<AdminGameListingListResponse>>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (legacySectionList) return;
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminGameListingList('public', debouncedSearch, offset, controller.signal, listingState)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit: pageSize });
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Game listings could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [legacySectionList, listingState, offset, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : (result?.offset ?? offset) + 1;
	const lastItem = Math.min((result?.offset ?? offset) + pageSize, totalItemCount);

	if (legacySectionList) {
		const next = new URLSearchParams(params);
		next.delete('type');
		return <Navigate replace to={`/section-game-listings?${next}`}/>;
	}

	return (
		<section className="page-content game-admin-page public-listings-page" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Catalog</p>
					<h1 id="page-title">Public listings</h1>
					<p className="page-description">Find public offers and manage them from the game’s Availability tab.</p>
				</div>
				<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline">
					<RefreshCw size={15}/> Refresh
				</Button>
			</div>
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search game listings" onChange={(event) => {
						update({ q: event.target.value, offset: '' }, true);
					}} placeholder="Search games or publishers" value={search}/>
				</label>
				<label className="status-filter">State<select aria-label="Filter public listing state" onChange={(event) => update({ state: event.target.value, offset: '' })} value={listingState}>
					{listingFilterOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
				</select></label>
			</div>
			<div className="table-frame">
				<div className="institution-table-header listing-table-header"><span>Game</span><span>Configuration</span><span>Price</span><span>Availability</span><span/></div>
				<AdminListStatus loading={isLoading} rowCount={result?.listingList.length} label="game listings" error={error} onRetry={() => setReloadKey(reloadKey + 1)}/>
				{!isLoading && !error && result?.listingList.length === 0 && <div className="empty-state"><div className="empty-mark"><Tags size={20}/></div><strong>No public listings found</strong><p>Try a different game or publisher search.</p></div>}
				{result && result.listingList.length > 0 && <div className="institution-rows">{result.listingList.map((listing) => <GameListingRow gameListing={listing} key={listing.id}/>)}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No listings' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading || Boolean(error)} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading || Boolean(error)} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function GameListingRow({ gameListing }: { gameListing: AdminGameListing }) {
	const { fromHere } = useAdminNavigation();
	const version = gameListing.gameVersion;
	const priceGroups = gameListing.priceGroupList ?? [];
	const languages = [...new Set(priceGroups.flatMap(({ languageList }) => languageList))];
	const priceDescription = priceGroups.map((group) => `${formatPrice(group.price)} · ${group.languageList.join(', ')}`).join(' / ');
	const detailHref = `/games/${gameListing.game.id}?tab=availability&kind=public#public-listing-${gameListing.id}`;

	return (
		<div className="institution-row listing-row">
			<div className="institution-name-cell">
				<div className="institution-row-mark"><Tags size={16}/></div>
				<div><Link state={fromHere} to={detailHref}>{gameListing.game.title}</Link><span><Link className="listing-publisher-link" state={fromHere} to={`/publishers/${gameListing.publisher.id}`}>{gameListing.publisher.name}</Link></span></div>
			</div>
			<div className="listing-variant"><span>Version {version.publisherVersion}{gameVersionSupportSuffix(version)}</span><small>{languages.join(', ') || 'No language configuration'}</small></div>
			<span className="listing-price">{priceDescription || 'No language prices'}</span>
			<div className="listing-terms">
				<span className={`publication-state state-${publicationState(gameListing.publishedAt)}`}>{publicationLabel(gameListing.publishedAt)}</span>
				{gameListing.startAt && <small>Starts {dateFormat.format(new Date(gameListing.startAt))}</small>}
				{gameListing.endAt && <small>Ends {dateFormat.format(new Date(gameListing.endAt))}</small>}
				{!gameListing.available && <small>Disabled</small>}
			</div>
			<Link aria-label={`Open ${gameListing.game.title}`} className="row-open" state={fromHere} to={detailHref}><ExternalLink size={15}/></Link>
		</div>
	);
}
