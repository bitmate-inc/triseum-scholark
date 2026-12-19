import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	ExternalLink,
	Gamepad2,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Trash2,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useRef,
	useState
} from 'react';
import {
	Link,
	useLocation,
	useNavigate,
	useParams,
	useSearchParams
} from 'react-router-dom';

import { ActionConfirmation } from '../../components/action-confirmation';
import { AdminSortSelect } from '../../components/admin-sort-select';
import { AdminTablePagination, sectionGamePageSizes } from '../../components/admin-table-pagination';
import { DateField } from '../../components/date-field';
import {
	type AdminGame,
	type AdminGameListResponse,
	type AdminGameProfile,
	type AdminGameProgressStructure,
	createAdminGame,
	type CreateAdminGameInput,
	createAdminGameVersion,
	type CreateAdminGameVersionInput,
	createAdminPublicGameListing,
	type CreateAdminPublicGameListingInput,
	createAdminSectionGameListing,
	getAdminGame,
	getAdminGameList,
	getAllPublishers,
	getPublisher,
	getSectionGameListingList,
	type Publisher,
	type SectionGameListingListResponse,
	updateAdminGame,
	updateAdminGameVersion,
	updateAdminPublicGameListing,
	type UpdateAdminPublicGameListingInput,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { gameAvailabilitySortOptions, getAdminSort } from '../../lib/admin-sort';
import { useEducationCreate } from '../../lib/education-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { SectionGameListingForm, toCreateSectionGameListingInput } from '../section-game-listings/section-game-listing-pages';
import { EventMappingFields, type MappingDraft } from './event-mapping-fields';
import { GameResources, GameVersionAgreement } from './game-documents';

const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function publicationLabel(publishedAt?: string): string {
	if (!publishedAt) {
		return 'Draft';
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

function isPublished(publishedAt?: string): boolean {
	return Boolean(publishedAt && new Date(publishedAt).getTime() <= Date.now());
}

function formatPrice(price: { currency: string; minorUnitAmount: number }): string {
	return new Intl.NumberFormat(undefined, {
		currency: price.currency,
		style: 'currency',
	}).format(price.minorUnitAmount / 100);
}

function formatDateTime(value?: string): string {
	return value ? dateTimeFormat.format(new Date(value)) : 'No end date';
}

export function GameListPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const { state: navigationState } = useLocation();
	const { back } = useAdminNavigation();
	const navigate = useNavigate();
	const publisherId = searchParams.get('publisherId') ?? '';
	const [publisher, setPublisher] = useState<Publisher>();
	const search = searchParams.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const publication = searchParams.get('publication') ?? '';
	const requestedPage = Number(searchParams.get('page'));
	const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / pageSize) ? requestedPage : 1;
	const offset = (page - 1) * pageSize;
	const returnParams = new URLSearchParams(searchParams);
	returnParams.delete('create');
	const listPath = returnParams.size ? `/games?${returnParams}` : '/games';

	function updateListParams(changes: Record<string, string>, replace = false) {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			for (const [key, value] of Object.entries(changes)) {
				if (value) next.set(key, value);
				else next.delete(key);
			}
			return next;
		}, { replace, state: navigationState });
	}
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useEducationCreate();
	const [result, setResult] = useState<AdminGameListResponse>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (!publisherId) {
			setPublisher(undefined);
			return;
		}
		const controller = new AbortController();
		getPublisher(publisherId, controller.signal).then((value) => {
			if (!controller.signal.aborted) setPublisher(value);
		}).catch(() => {
			if (!controller.signal.aborted) setPublisher(undefined);
		});
		return () => controller.abort();
	}, [publisherId]);

	useEffect(() => {
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminGameList(debouncedSearch, offset, publication, publisherId, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Games could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [offset, publication, publisherId, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	return (
		<section className="page-content" aria-labelledby="page-title">
			{back && <Link className="back-link" state={back.state} to={back.path}><ArrowLeft size={15}/> Back</Link>}
			<div className="page-heading">
				<div>
					<p className="eyebrow">Catalog</p>
					<h1 id="page-title">Games</h1>
					<p className="page-description">Review catalog records, publication states, versions, and listings.</p>
				</div>
				<div className="institution-heading-actions">
					<Button className="refresh-button" onClick={() => setCreateOpen(!isCreateOpen)} size="sm" type="button" variant={isCreateOpen ? 'outline' : 'default'}>
						{isCreateOpen ? <X size={15}/> : <Plus size={15}/>} {isCreateOpen ? 'Cancel' : 'Add game'}
					</Button>
					<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline">
						<RefreshCw size={15}/> Refresh
					</Button>
				</div>
			</div>
			{isCreateOpen && (
				<GameForm
					initialPublisherId={publisherId || undefined}
					onCancel={() => setCreateOpen(false)}
					onSubmit={async (input) => {
						const game = await createAdminGame(input);
						setCreateOpen(false);
						navigate(`/games/${game.id}`, { replace: true, state: { listPath, gameListState: navigationState } });
					}}
					submitLabel="Create game"
				/>
			)}
			{publisherId && <p className="filter-context">Publisher: {publisher ? <Link to={`/publishers/${publisher.id}`}>{publisher.name}</Link> : 'filtered'} <button onClick={() => updateListParams({ publisherId: '', page: '' })} type="button">Clear filter</button></p>}
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search games" onChange={(event) => updateListParams({ q: event.target.value, page: '' }, true)} type="search" placeholder="Search games or slugs" value={search}/>
				</label>
				<label className="status-filter"><span>Publication</span><select aria-label="Filter games by publication" onChange={(event) => updateListParams({ publication: event.target.value, page: '' })} value={publication}>
					<option value="">All states</option>
					<option value="published">Published</option>
					<option value="scheduled">Scheduled</option>
					<option value="unpublished">Draft</option>
				</select></label>
				{(search || publication || publisherId) && <Button onClick={() => updateListParams({ q: '', publication: '', publisherId: '', page: '' })} size="sm" type="button" variant="ghost">Reset filters</Button>}
			</div>
			<div className="table-frame">
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey(reloadKey + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading games" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.gameList.length === 0 && <div className="empty-state"><div className="empty-mark"><Gamepad2 size={20}/></div><strong>No games found</strong><p>{search || publication || publisherId ? 'Try another search or reset the filters.' : 'Add a game to start building the catalog.'}</p></div>}
				{!isLoading && !error && result && result.gameList.length > 0 && <div aria-label="Game catalog" role="table">
					<div className="institution-table-header game-table-header" role="row"><span role="columnheader">Game</span><span role="columnheader">Publisher</span><span role="columnheader">Publication</span></div>
					<div className="institution-rows" role="rowgroup">{result.gameList.map((game) => <GameRow game={game} key={game.id} listPath={listPath}/>)}</div>
				</div>}
			</div>
			<div className="table-pagination">
				<span aria-live="polite">{isLoading ? 'Loading games…' : totalItemCount === 0 ? 'No games' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => updateListParams({ page: page > 2 ? String(page - 1) : '' })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => updateListParams({ page: String(page + 1) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function GameRow({ game, listPath }: { game: AdminGame; listPath: string }) {
	const { state: gameListState } = useLocation();
	return (
		<div className="institution-row game-row" role="row">
			<div className="institution-name-cell" role="cell">
				<div className="institution-row-mark"><Gamepad2 size={17}/></div>
				<div><Link className="game-manage-link" state={{ listPath, gameListState }} to={`/games/${game.id}`}>{game.title}<ChevronRight aria-hidden="true" size={15}/></Link><span>{game.slug}{game.featured ? ' · Featured' : ''}</span></div>
			</div>
			<div role="cell"><Link className="game-publisher-link" to={`/publishers/${game.publisher.id}`}>{game.publisher.name}</Link></div>
			<div role="cell"><span className={`publication-state state-${publicationState(game.publishedAt)}`}>{publicationLabel(game.publishedAt)}</span></div>
		</div>
	);
}

export function GameDetailPage() {
	const { id = '' } = useParams();
	const { state } = useLocation();
	const { back } = useAdminNavigation();
	const source = state?.listPath;
	const listPath = typeof source === 'string' && (source === '/games' || source.startsWith('/games?')) ? source : '/games';
	const [game, setGame] = useState<AdminGameProfile>();
	const [error, setError] = useState<string>();
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setGame(undefined);
		setError(undefined);
		getAdminGame(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setGame(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Game details could not be loaded.');
			});

		return () => controller.abort();
	}, [id, reloadKey]);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state ?? state?.gameListState} to={back?.path ?? listPath}><ArrowLeft aria-hidden="true" size={15}/> {back ? 'Back' : 'Back to games'}</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
			{!error && !game && <div className="detail-loading" role="status">Loading game...</div>}
			{game && <GameDetails game={game}/>}
		</section>
	);
}

function GameDetails({ game }: { game: AdminGameProfile }) {
	const location = useLocation();
	const navigate = useNavigate();
	const [currentGame, setCurrentGame] = useState(game);
	const [isEditing, setEditing] = useState(false);
	const [isVersionFormOpen, setVersionFormOpen] = useState(false);
	const [editingVersionId, setEditingVersionId] = useState<string>();
	const [versionSearch, setVersionSearch] = useState('');
	const [replacementVersion, setReplacementVersion] = useState<AdminGameVersionProfile>();
	const [sectionCounts, setSectionCounts] = useState<{ total: number; live: number }>();
	const [versionListingCount, setVersionListingCount] = useState<{ versionId: string; total: number }>();
	const [sectionReload, setSectionReload] = useState(0);
	const pageParams = new URLSearchParams(location.search);
	const gameNavState = { listPath: location.state?.listPath, gameListState: location.state?.gameListState, adminBack: location.state?.adminBack };
	const requestedTab = pageParams.get('tab');
	const tab = requestedTab === 'availability' || requestedTab === 'versions' || requestedTab === 'overview' || requestedTab === 'resources'
		? requestedTab
		: location.hash.startsWith('#game-version-') ? 'versions' : 'overview';

	useEffect(() => {
		if (tab !== 'overview') return;
		const controller = new AbortController();
		void Promise.all([
			getSectionGameListingList('', 0, '', '', controller.signal, 1, game.id),
			getSectionGameListingList('', 0, '', '', controller.signal, 1, game.id, undefined, { availability: 'live' }),
		]).then(([all, live]) => {
			if (!controller.signal.aborted) setSectionCounts({ total: all.totalItemCount, live: live.totalItemCount });
		}).catch(() => undefined);
		return () => controller.abort();
	}, [game.id, sectionReload, tab]);

	function tabPath(nextTab: typeof tab, versionId?: string) {
		const params = new URLSearchParams({ tab: nextTab });
		if (nextTab === 'availability' && versionId) params.set('version', versionId);
		const fromAvailabilityVersion = pageParams.get('version');
		const versionHash = location.hash || (fromAvailabilityVersion ? `#game-version-${encodeURIComponent(fromAvailabilityVersion)}` : '');
		return `?${params}${nextTab === 'versions' ? versionHash : ''}`;
	}

	function openAvailability(versionId: string, action?: 'public' | 'section') {
		navigate(tabPath('availability', versionId), { state: { ...gameNavState, availabilityAction: action } });
	}

	function openNewVersion(template?: AdminGameVersionProfile) {
		setReplacementVersion(template);
		setVersionFormOpen(true);
		navigate(tabPath('versions'), { state: gameNavState });
	}
	const newVersionFormRef = useRef<HTMLDivElement>(null);
	const visibleVersions = currentGame.versionList.filter((version) => version.publisherVersion.toLowerCase().includes(versionSearch.trim().toLowerCase()));

	useEffect(() => {
		if (tab === 'versions' && isVersionFormOpen) newVersionFormRef.current?.querySelector('input')?.focus();
	}, [isVersionFormOpen, tab]);
	const skipVersionHashScrollRef = useRef(false);
	const versionIdFromHash = location.hash.startsWith('#game-version-')
		? location.hash.slice('#game-version-'.length)
		: undefined;
	const selectedVersion = currentGame.versionList.find((version) => version.id === (editingVersionId ?? versionIdFromHash))
		?? currentGame.versionList[0];
	const isEditingSelectedVersion = Boolean(selectedVersion && editingVersionId === selectedVersion.id);
	const listingCount = currentGame.versionList.reduce((count, version) => count + version.publicListingList.length, 0);

	const selectedVersionId = selectedVersion?.id;
	useEffect(() => {
		if (tab !== 'versions' || !selectedVersionId) return;
		const controller = new AbortController();
		void getSectionGameListingList('', 0, '', '', controller.signal, 1, game.id, undefined, { gameVersionId: selectedVersionId })
			.then(({ totalItemCount }) => {
				if (!controller.signal.aborted) setVersionListingCount({ versionId: selectedVersionId, total: totalItemCount });
			}).catch(() => undefined);
		return () => controller.abort();
	}, [game.id, sectionReload, selectedVersionId, tab]);

	function selectVersion(versionId: string): void {
		const hash = `#game-version-${versionId}`;
		if (location.hash === hash) {
			return;
		}
		skipVersionHashScrollRef.current = window.matchMedia('(min-width: 1280px)').matches;
		navigate({
			hash,
			pathname: location.pathname,
			search: location.search,
		}, { state: gameNavState });
	}

	useEffect(() => {
		if (skipVersionHashScrollRef.current) {
			skipVersionHashScrollRef.current = false;
			return;
		}
		const anchorId = location.hash.slice(1);
		if (anchorId) {
			const selectedPanel = document.getElementById(anchorId);
			selectedPanel?.scrollIntoView({ block: 'start' });
			selectedPanel?.focus({ preventScroll: true });
		}
	}, [location.hash]);

	return (
		<>
			<div className="detail-heading">
				<div className="detail-mark"><Gamepad2 size={22}/></div>
				<div><p className="eyebrow">Catalog / Games</p><h1 id="page-title">{currentGame.title}</h1><p className="page-description"><Link className="game-profile-publisher" to={`/publishers/${currentGame.publisher.id}`}>{currentGame.publisher.name}</Link> · {currentGame.versionList.length} {currentGame.versionList.length === 1 ? 'version' : 'versions'} · {listingCount} public {listingCount === 1 ? 'listing' : 'listings'}</p></div>
				<span className={`publication-state state-${publicationState(currentGame.publishedAt)}`}>{publicationLabel(currentGame.publishedAt)}</span>
				{tab === 'overview' && !isEditing && !isPublished(currentGame.publishedAt) && <Button className="refresh-button" onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit game</Button>}
			</div>
			<nav aria-label="Game management" className="game-workflow-tabs">
				{(['overview', 'versions', 'availability', 'resources'] as const).map((item) => {
					const label = item === 'overview' ? 'Overview' : item === 'versions' ? 'Versions' : item === 'resources' ? 'Resources' : 'Availability';
					return <Link aria-current={tab === item ? 'page' : undefined} key={item} state={gameNavState} to={tabPath(item)}>{label}</Link>;
				})}
			</nav>
			<div hidden={tab !== 'overview'}>
				<>
					<GameReleaseOverview game={currentGame} openNewVersion={() => openNewVersion()} sectionCounts={sectionCounts} openAvailability={openAvailability}/>

					{isEditing && (
						<GameForm
							game={currentGame}
							onCancel={() => setEditing(false)}
							onSubmit={async (input) => {
								setCurrentGame(await updateAdminGame(currentGame.id, {
									description: input.description,
									featured: input.featured,
									publishedAt: input.publishedAt || null,
									slug: input.slug,
									summary: input.summary,
									title: input.title,
								}));
								setEditing(false);
							}}
							submitLabel="Save changes"
						/>
					)}
					<section className="detail-section">
						<h2>Game profile</h2>
						<dl className="detail-grid">
							<div><dt>Publisher</dt><dd><Link to={`/publishers/${currentGame.publisher.id}`}>{currentGame.publisher.name}</Link></dd></div>
							<div><dt>Slug</dt><dd>{currentGame.slug}</dd></div>
							<div><dt>Featured</dt><dd>{currentGame.featured ? 'Yes' : 'No'}</dd></div>
							{currentGame.summary && <div><dt>Summary</dt><dd>{currentGame.summary}</dd></div>}
							{currentGame.description && <div className="game-description-field"><dt>Description</dt><dd>{currentGame.description}</dd></div>}
						</dl>
					</section>
				</>
			</div>
			{tab === 'resources' && <GameResources game={currentGame} key={currentGame.id}/>}
			<div hidden={tab !== 'versions'}>
				{isVersionFormOpen && <div className="game-new-version" ref={newVersionFormRef}><GameVersionForm
					onCancel={() => setVersionFormOpen(false)}
					template={replacementVersion}
					onSubmit={async (input) => {
						const updatedGame = await createAdminGameVersion(currentGame.id, {
							...input,
							progressStructure: input.progressStructure ?? undefined,
							publishedAt: input.publishedAt ?? undefined,
							supportedUntil: input.supportedUntil ?? undefined,
						});
						setCurrentGame(updatedGame);
						setVersionFormOpen(false);
						const addedVersion = updatedGame.versionList.find((version) =>
							!currentGame.versionList.some((currentVersion) => currentVersion.id === version.id),
						);
						if (addedVersion) {
							setVersionSearch('');
							selectVersion(addedVersion.id);
						}
					}}
				/></div>}
				<div className="game-version-workspace">
					<section aria-labelledby="game-versions-heading" className="game-version-master">
						<div className="game-version-section-heading">
							<h2 id="game-versions-heading">Versions ({currentGame.versionList.length})</h2>
							<Button disabled={Boolean(editingVersionId)} onClick={() => isVersionFormOpen ? setVersionFormOpen(false) : openNewVersion()} size="sm" type="button" variant={isVersionFormOpen ? 'outline' : 'default'}>{isVersionFormOpen ? <X size={14}/> : <Plus size={14}/>} {isVersionFormOpen ? 'Cancel' : 'Add version'}</Button>
						</div>

						{currentGame.versionList.length > 5 && <label className="search-field game-version-search"><Search aria-hidden="true" size={16}/><input aria-label="Find a version" onChange={(event) => setVersionSearch(event.target.value)} placeholder="Find a version" type="search" value={versionSearch}/></label>}
						{currentGame.versionList.length > 0 && <div aria-label="Game versions" className="game-version-master-table" role="group">

							<div className="game-version-row-list">
								{visibleVersions.map((version) => <button aria-pressed={selectedVersion?.id === version.id} className={`game-version-row${selectedVersion?.id === version.id ? ' is-selected' : ''}`} disabled={Boolean(isVersionFormOpen || (editingVersionId && editingVersionId !== version.id))} key={version.id} onClick={() => selectVersion(version.id)} type="button">
									<span className="game-version-version-cell"><strong>Version {version.publisherVersion}{gameVersionSupportSuffix(version)}</strong><small>{publicationLabel(version.publishedAt)}</small></span>
									<span className="game-version-listing-count"><strong>{version.publicListingList.length}</strong><small>{version.publicListingList.length === 1 ? 'listing' : 'listings'}</small></span>
								</button>)}
							</div>
						</div>}
						{visibleVersions.length === 0 && <p className="game-version-empty" role="status">{currentGame.versionList.length ? 'No versions match your search.' : 'Add a version to configure its runtime and public listings.'}</p>}
					</section>

					{selectedVersion && <section aria-labelledby={`game-version-${selectedVersion.id}-heading`} className="game-version-detail" id={`game-version-${selectedVersion.id}`} tabIndex={-1}>
						<div className="game-version-detail-heading">
							<div><h2 id={`game-version-${selectedVersion.id}-heading`}>Version {selectedVersion.publisherVersion}{gameVersionSupportSuffix(selectedVersion)}</h2></div>
							<div className="game-version-detail-actions">
								<span className={`publication-state state-${publicationState(selectedVersion.publishedAt)}`}>{publicationLabel(selectedVersion.publishedAt)}</span>
								<Button disabled={isVersionFormOpen || Boolean(editingVersionId && !isEditingSelectedVersion)} onClick={() => {
									if (isEditingSelectedVersion) {
										setEditingVersionId(undefined);
									} else {
										setEditingVersionId(selectedVersion.id);
									}
								}} size="sm" type="button" variant="outline">{isEditingSelectedVersion ? <X size={13}/> : <Pencil size={13}/>} {isEditingSelectedVersion ? 'Cancel edit' : 'Edit version'}</Button>
							</div>
						</div>
						<div className="game-version-workflow-actions">
							<Link className="back-link" state={gameNavState} to={tabPath('availability', selectedVersion.id)}>Manage availability for this version <ChevronRight aria-hidden="true" size={15}/></Link>
							{!isVersionFormOpen && !isEditingSelectedVersion && !selectedVersion.publicListingList.length && (versionListingCount?.versionId === selectedVersion.id && versionListingCount.total === 0) && <>
								<Button onClick={() => openAvailability(selectedVersion.id, 'public')} size="sm" type="button">Create a public listing</Button>
								<Button onClick={() => openAvailability(selectedVersion.id, 'section')} size="sm" type="button" variant="outline">Assign to a section</Button>
							</>}
							{isPublished(selectedVersion.publishedAt) && <Button disabled={isVersionFormOpen || isEditingSelectedVersion} onClick={() => openNewVersion(selectedVersion)} size="sm" type="button" variant="outline">Create replacement version</Button>}
						</div>
						<div className="game-version-metadata">
							<div><span>Supported through (UTC)</span><strong>{selectedVersion.supportedUntil ?? 'No end date set'}</strong></div>
							<div><span>Runtime</span>{selectedVersion.runUrl ? <a href={selectedVersion.runUrl} rel="noreferrer" target="_blank">Open runtime <ExternalLink size={13}/></a> : <strong>No browser runtime</strong>}</div>
						</div>
						{tab === 'versions' && <GameVersionAgreement game={currentGame} key={selectedVersion.id} versionId={selectedVersion.id}/>}
						{selectedVersion.description && <p className="game-version-description">{selectedVersion.description}</p>}
						{isEditingSelectedVersion && <GameVersionForm
							onCancel={() => setEditingVersionId(undefined)}
							onSubmit={async (input) => {
								setCurrentGame(await updateAdminGameVersion(currentGame.id, selectedVersion.id, { ...input, expectedRevision: selectedVersion.editRevision }));
								setEditingVersionId(undefined);
							}}
							version={selectedVersion}
						/>}
					</section>}
				</div>
			</div>
			{tab === 'availability' && <GameAvailability
				game={currentGame}
				initialVersionId={pageParams.get('version') ?? ''}
				key={location.search}
				onGameSaved={setCurrentGame}
				onSectionSaved={() => setSectionReload((key) => key + 1)}
				sectionReload={sectionReload}
			/>}

		</>
	);
}

type ProgressMetricDefinition = AdminGameProgressStructure['sectionList'][number]['metricList'][number];
type ProgressSectionDefinition = AdminGameProgressStructure['sectionList'][number];

type ProgressMetricDraft = {
	id: string;
	key: string;
	label: string;
	pointsPossible: string;
};

type ProgressSectionDraft = {
	id: string;
	originalIndex?: string;
	label: string;
	metricList: ProgressMetricDraft[];
	childList: ProgressSectionDraft[];
	isExpanded: boolean;
};

let progressDraftId = 0;

function createProgressDraftId(prefix: string): string {
	progressDraftId += 1;
	return `${prefix}-${progressDraftId}`;
}

function createProgressMetricDraft(metric?: ProgressMetricDefinition): ProgressMetricDraft {
	return {
		id: createProgressDraftId('metric'),
		key: metric?.key ?? '',
		label: metric?.label ?? '',
		pointsPossible: metric?.pointsPossible == null ? '' : String(metric.pointsPossible),
	};
}

function createProgressSectionDraft(section?: ProgressSectionDefinition): ProgressSectionDraft {
	return {
		childList: [],
		id: createProgressDraftId('section'),
		originalIndex: section?.sectionIndex,
		isExpanded: !section,
		label: section?.label ?? '',
		metricList: section?.metricList.map(createProgressMetricDraft) ?? [],
	};
}

function buildProgressSectionDraftList(sectionList: ProgressSectionDefinition[]): ProgressSectionDraft[] {
	const sectionDraftByIndex = new Map<string, ProgressSectionDraft>();
	for (const section of sectionList) {
		sectionDraftByIndex.set(section.sectionIndex, createProgressSectionDraft(section));
	}

	const rootList: ProgressSectionDraft[] = [];
	for (const section of sectionList) {
		const sectionDraft = sectionDraftByIndex.get(section.sectionIndex)!;
		const separatorIndex = section.sectionIndex.lastIndexOf('.');
		if (separatorIndex < 0) {
			rootList.push(sectionDraft);
			continue;
		}

		const parentDraft = sectionDraftByIndex.get(section.sectionIndex.slice(0, separatorIndex));
		if (parentDraft) {
			parentDraft.childList.push(sectionDraft);
		} else {
			rootList.push(sectionDraft);
		}
	}

	return rootList;
}

function flattenProgressSectionDraftList(
	sectionList: ProgressSectionDraft[],
	schemaVersion: number,
	indexByDraftId?: Map<string, string>,
): AdminGameProgressStructure {
	const flatSectionList: ProgressSectionDefinition[] = [];

	function visitSectionList(currentSectionList: ProgressSectionDraft[], parentSectionIndex = ''): void {
		currentSectionList.forEach((section, index) => {
			const sectionIndex = parentSectionIndex ? `${parentSectionIndex}.${index}` : String(index);
			indexByDraftId?.set(section.id, sectionIndex);
			flatSectionList.push({
				metricList: section.metricList.map((metric) => ({
					key: metric.key.trim(),
					label: metric.label.trim(),
					...(metric.pointsPossible.trim() ? { pointsPossible: Number(metric.pointsPossible) } : {}),
				})),
				sectionIndex,
				label: section.label.trim(),
			});
			visitSectionList(section.childList, sectionIndex);
		});
	}

	visitSectionList(sectionList);
	return { schemaVersion, sectionList: flatSectionList };
}

function updateProgressSectionDraftList(
	sectionList: ProgressSectionDraft[],
	sectionId: string,
	update: (section: ProgressSectionDraft) => ProgressSectionDraft,
): ProgressSectionDraft[] {
	return sectionList.map((section) => section.id === sectionId
		? update(section)
		: { ...section, childList: updateProgressSectionDraftList(section.childList, sectionId, update) },
	);
}

function appendProgressSectionDraft(
	sectionList: ProgressSectionDraft[],
	parentSectionId?: string,
): ProgressSectionDraft[] {
	if (!parentSectionId) {
		return [...sectionList, createProgressSectionDraft()];
	}

	return updateProgressSectionDraftList(sectionList, parentSectionId, (section) => ({
		...section,
		childList: [...section.childList, createProgressSectionDraft()],
	}));
}

function removeProgressSectionDraft(sectionList: ProgressSectionDraft[], sectionId: string): ProgressSectionDraft[] {
	return sectionList
		.filter((section) => section.id !== sectionId)
		.map((section) => ({ ...section, childList: removeProgressSectionDraft(section.childList, sectionId) }));
}

function moveProgressSectionDraft(sectionList: ProgressSectionDraft[], sectionId: string, offset: -1 | 1): ProgressSectionDraft[] {
	const sectionIndex = sectionList.findIndex((section) => section.id === sectionId);
	if (sectionIndex >= 0) {
		const targetIndex = sectionIndex + offset;
		if (targetIndex < 0 || targetIndex >= sectionList.length) {
			return sectionList;
		}

		const nextSectionList = [...sectionList];
		[nextSectionList[sectionIndex], nextSectionList[targetIndex]] = [nextSectionList[targetIndex], nextSectionList[sectionIndex]];
		return nextSectionList;
	}

	return sectionList.map((section) => ({
		...section,
		childList: moveProgressSectionDraft(section.childList, sectionId, offset),
	}));
}

function GameProgressSectionEditor({
	section,
	sectionIndex,
	siblingIndex,
	siblingCount,
	onAddSection,
	onAddMetric,
	onRemoveMetric,
	onMoveSection,
	onRemoveSection,
	onToggle,
	onUpdateLabel,
	onUpdateMetric,
}: {
	section: ProgressSectionDraft;
	sectionIndex: string;
	siblingIndex: number;
	siblingCount: number;
	onAddSection: (parentSectionId: string) => void;
	onAddMetric: (sectionId: string) => void;
	onRemoveMetric: (sectionId: string, metricId: string) => void;
	onMoveSection: (sectionId: string, offset: -1 | 1) => void;
	onRemoveSection: (sectionId: string) => void;
	onToggle: (sectionId: string, isExpanded: boolean) => void;
	onUpdateLabel: (sectionId: string, label: string) => void;
	onUpdateMetric: (sectionId: string, metricId: string, update: Partial<ProgressMetricDraft>) => void;
}) {
	const metricCountLabel = section.metricList.length === 1 ? '1 metric' : `${section.metricList.length} metrics`;
	const childCountLabel = section.childList.length === 1 ? '1 sub-section' : `${section.childList.length} sub-sections`;

	return (
		<details
			className="game-progress-section"
			open={section.isExpanded}
			onToggle={(event) => onToggle(section.id, event.currentTarget.open)}
		>
			<summary className="game-progress-section-summary">
				<code>{sectionIndex}</code>
				<strong>{section.label || 'Untitled section'}</strong>
				<span>{metricCountLabel}{section.childList.length > 0 ? ` · ${childCountLabel}` : ''}</span>
			</summary>
			<div className="game-progress-section-content">
				<div className="game-progress-section-fields">
					<label className="game-progress-section-label">Section label<input aria-label={`Label for section ${sectionIndex}`} maxLength={200} onChange={(event) => onUpdateLabel(section.id, event.target.value)} required value={section.label}/></label>
					<div className="game-progress-section-actions">
						<Button aria-label={`Move section ${sectionIndex} up`} disabled={siblingIndex === 0} onClick={() => onMoveSection(section.id, -1)} size="icon" title="Move up" type="button" variant="ghost"><ChevronUp/></Button>
						<Button aria-label={`Move section ${sectionIndex} down`} disabled={siblingIndex === siblingCount - 1} onClick={() => onMoveSection(section.id, 1)} size="icon" title="Move down" type="button" variant="ghost"><ChevronDown/></Button>
						<Button onClick={() => onAddSection(section.id)} size="sm" type="button" variant="outline"><Plus size={14}/> Sub-section</Button>
						<Button aria-label={`Remove section ${sectionIndex}`} onClick={() => onRemoveSection(section.id)} size="icon" title="Remove section and descendants" type="button" variant="ghost"><Trash2/></Button>
					</div>
				</div>
				<div className="game-progress-metrics">
					<div className="game-progress-metrics-heading">
						<strong>Metrics</strong>
						<Button onClick={() => onAddMetric(section.id)} size="sm" type="button" variant="outline"><Plus size={14}/> Add metric</Button>
					</div>
					{section.metricList.length === 0 && <p className="game-progress-empty-metrics">No metrics configured.</p>}
					{section.metricList.length > 0 && (
						<div className="game-progress-metric-table">
							<div className="game-progress-metric-columns"><span>Key</span><span>Label</span><span>Possible points</span><span/></div>
							{section.metricList.map((metric, metricIndex) => (
								<div className="game-progress-metric-row" key={metric.id}>
									<input aria-label={`Metric key for section ${sectionIndex}, row ${metricIndex + 1}`} autoComplete="off" maxLength={120} onChange={(event) => onUpdateMetric(section.id, metric.id, { key: event.target.value })} placeholder="points" required value={metric.key}/>
									<input aria-label={`Metric label for section ${sectionIndex}, row ${metricIndex + 1}`} maxLength={200} onChange={(event) => onUpdateMetric(section.id, metric.id, { label: event.target.value })} placeholder="Points" required value={metric.label}/>
									<input aria-label={`Possible points for section ${sectionIndex}, row ${metricIndex + 1}`} min="0.01" onChange={(event) => onUpdateMetric(section.id, metric.id, { pointsPossible: event.target.value })} placeholder="Not gradeable" step="any" type="number" value={metric.pointsPossible}/>
									<Button aria-label={`Remove metric ${metric.key || metricIndex + 1}`} onClick={() => onRemoveMetric(section.id, metric.id)} size="icon" title="Remove metric" type="button" variant="ghost"><Trash2/></Button>
								</div>
							))}
						</div>
					)}
				</div>
				{section.childList.length > 0 && (
					<div className="game-progress-child-list">
						{section.childList.map((childSection, childIndex) => (
							<GameProgressSectionEditor
								key={childSection.id}
								section={childSection}
								sectionIndex={`${sectionIndex}.${childIndex}`}
								siblingIndex={childIndex}
								siblingCount={section.childList.length}
								onAddSection={onAddSection}
								onAddMetric={onAddMetric}
								onRemoveMetric={onRemoveMetric}
								onMoveSection={onMoveSection}
								onRemoveSection={onRemoveSection}
								onToggle={onToggle}
								onUpdateLabel={onUpdateLabel}
								onUpdateMetric={onUpdateMetric}
							/>
						))}
					</div>
				)}
			</div>
		</details>
	);
}

type AdminGameVersionFormInput = Omit<CreateAdminGameVersionInput, 'publishedAt' | 'progressStructure' | 'supportedUntil'> & {
	publishedAt?: string | null;
	supportedUntil?: string | null;
	progressStructure?: AdminGameProgressStructure | null;
};

function GameVersionForm({
	onCancel,
	onSubmit,
	template,
	version,
}: {
	onCancel: () => void;
	onSubmit: (input: AdminGameVersionFormInput) => Promise<void>;
	template?: AdminGameVersionProfile;
	version?: AdminGameVersionProfile;
}) {
	const initial = version ?? template;
	const [supportedUntil, setSupportedUntil] = useState(initial?.supportedUntil ?? '');
	const [publisherVersion, setPublisherVersion] = useState(version?.publisherVersion ?? '');
	const [description, setDescription] = useState(initial?.description ?? '');
	const [runUrl, setRunUrl] = useState(initial?.runUrl ?? '');
	const [publishedAt, setPublishedAt] = useState(toDateTimeInput(version?.publishedAt));
	const [isProgressStructureEnabled, setProgressStructureEnabled] = useState(Boolean(initial?.progressStructure));

	const [progressSchemaVersion, setProgressSchemaVersion] = useState(initial?.progressStructure?.schemaVersion ?? 1);
	const [progressSectionList, setProgressSectionList] = useState(() =>
		buildProgressSectionDraftList(initial?.progressStructure?.sectionList ?? []),
	);
	const indexByDraftId = new Map<string, string>();
	const draftStructure = flattenProgressSectionDraftList(progressSectionList, progressSchemaVersion, indexByDraftId);
	const [eventMappings, setEventMappings] = useState<MappingDraft[]>(() => {
		const draftIdByOriginalIndex = new Map<string, string>();
		function visit(sections: ProgressSectionDraft[]) {
			for (const section of sections) {
				if (section.originalIndex !== undefined) draftIdByOriginalIndex.set(section.originalIndex, section.id);
				visit(section.childList);
			}
		}
		visit(progressSectionList);
		return (initial?.progressStructure?.eventMappings ?? []).map((mapping) => ({
			...mapping, id: createProgressDraftId('mapping'), eventSchemaVersion: String(mapping.eventSchemaVersion),
			sectionIndex: draftIdByOriginalIndex.get(mapping.sectionIndex) ?? mapping.sectionIndex,
		}));
	});
	const mappingTargets = [...indexByDraftId].map(([id, index]) => {
			const section = draftStructure.sectionList.find((item) => item.sectionIndex === index)!;
			return { ...section, sectionIndex: id, label: `${section.label || 'Untitled level'} (${index})` };
		});
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);
	const [review, setReview] = useState<AdminGameVersionFormInput>();

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		const progressStructure = isProgressStructureEnabled
			? draftStructure
			: version ? null : undefined;

		try {
			if (progressStructure) {
				progressStructure.eventMappings = eventMappings.map(({ sectionIndex, eventSchemaVersion, eventType, sectionPath, matchPath, matchValue, metrics, complete }) => {
					const target = mappingTargets.find((section) => section.sectionIndex === sectionIndex);
					if (!target || metrics?.some(({ key }) => !target.metricList.some((metric) => metric.key === key))) {
						throw new Error('Choose a valid level and metric for each event mapping.');
					}
					if ((!matchPath?.trim() && matchValue) || (!complete && !metrics?.length)) {
						throw new Error('Each mapping needs a completion action or metric. An expected value needs a match field.');
					}
					return {
						sectionIndex: indexByDraftId.get(sectionIndex)!,
						eventSchemaVersion: Number(eventSchemaVersion), eventType: eventType.trim(), complete,
						sectionPath: sectionPath?.trim() || undefined,
						matchPath: matchPath?.trim() || undefined, matchValue: matchPath?.trim() ? matchValue ?? '' : undefined,
						metrics: metrics?.map((metric) => ({ ...metric, path: metric.path.trim() })),
					};
				});
			}
			const input = {
				description: description.trim(),
				publishedAt: publishedAt ? toSavedDate(publishedAt, version?.publishedAt) : version ? null : undefined,
				progressStructure,
				publisherVersion: publisherVersion.trim(),
				supportedUntil: supportedUntil || (version ? null : undefined),
				runUrl: runUrl.trim() || null,
			};
			if (isPublished(version?.publishedAt) || publishedAt) setReview(input);
			else await save(input);
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Game version could not be saved.');
		}
	}

	async function save(input: AdminGameVersionFormInput) {
		setReview(undefined);
		setSaving(true);
		try {
			await onSubmit(input);
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Game version could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<form className="institution-form game-version-form" onSubmit={handleSubmit}>
			<div className="game-version-form-intro">
				<strong>{version ? 'Runtime version details' : 'Set up a runtime version'}</strong>
				<p>Connect this publisher version to the hosted game runtime.</p>
			</div>
			{template && <p className="game-empty-note">Runtime and progress settings were copied from version {template.publisherVersion}. Enter a new version number and review the settings before publishing.</p>}
			<div className="institution-form-fields game-version-form-fields">
				<DateField label="Supported through (UTC)" value={supportedUntil} onChange={setSupportedUntil} type="date" timeZone="utc" endDate clearable help="Leave blank if there is no scheduled support end date."/>
					<label>Publisher version<input autoComplete="off" maxLength={120} onChange={(event) => setPublisherVersion(event.target.value)} required value={publisherVersion}/></label>
					<label>Runtime URL<input autoComplete="url" onChange={(event) => setRunUrl(event.target.value)} placeholder="https://games.example.edu/runtime" required={Boolean(publishedAt)} type="url" value={runUrl}/><span>Enter the HTTP or HTTPS Play URL for this version.</span></label>
					<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={2} value={description}/></label>
					<div className="game-progress-builder">
						{isProgressStructureEnabled ? (
							<>
								<div className="game-progress-builder-heading">
									<div><strong>Progress structure</strong><p>Section indices follow order. Only metrics with possible points count toward grades.</p></div>
									<div className="game-progress-builder-controls">
										<label>Schema version<input min="1" onChange={(event) => setProgressSchemaVersion(Math.max(1, Number(event.target.value) || 1))} required step="1" type="number" value={progressSchemaVersion}/></label>
										<Button onClick={() => setProgressSectionList((current) => appendProgressSectionDraft(current))} size="sm" type="button" variant="outline"><Plus size={14}/> Add section</Button>
										<Button aria-label="Remove progress structure" onClick={() => setProgressStructureEnabled(false)} size="icon" title="Remove progress structure" type="button" variant="ghost"><Trash2/></Button>
									</div>
								</div>
								{progressSectionList.length > 0 ? (
									<div className="game-progress-section-list">
										{progressSectionList.map((section, index) => (
											<GameProgressSectionEditor
												key={section.id}
												section={section}
												sectionIndex={String(index)}
												siblingIndex={index}
												siblingCount={progressSectionList.length}
												onAddSection={(parentSectionId) => setProgressSectionList((current) => appendProgressSectionDraft(current, parentSectionId))}
												onAddMetric={(sectionId) => setProgressSectionList((current) => updateProgressSectionDraftList(current, sectionId, (currentSection) => ({
													...currentSection,
													metricList: [...currentSection.metricList, createProgressMetricDraft()],
												})))}
												onMoveSection={(sectionId, offset) => setProgressSectionList((current) => moveProgressSectionDraft(current, sectionId, offset))}
												onRemoveMetric={(sectionId, metricId) => setProgressSectionList((current) => updateProgressSectionDraftList(current, sectionId, (currentSection) => ({
													...currentSection,
													metricList: currentSection.metricList.filter((metric) => metric.id !== metricId),
												})))}
												onRemoveSection={(sectionId) => setProgressSectionList((current) => removeProgressSectionDraft(current, sectionId))}
												onToggle={(sectionId, isExpanded) => setProgressSectionList((current) => updateProgressSectionDraftList(current, sectionId, (currentSection) => ({ ...currentSection, isExpanded })))}
												onUpdateLabel={(sectionId, label) => setProgressSectionList((current) => updateProgressSectionDraftList(current, sectionId, (currentSection) => ({ ...currentSection, label })))}
												onUpdateMetric={(sectionId, metricId, update) => setProgressSectionList((current) => updateProgressSectionDraftList(current, sectionId, (currentSection) => ({
													...currentSection,
													metricList: currentSection.metricList.map((metric) => metric.id === metricId ? { ...metric, ...update } : metric),
												})))}
											/>
										))}
									</div>
								) : <p className="game-progress-empty">No sections configured. This structure can still be used with summary-only progress.</p>}
							</>
						) : (
							<div className="game-progress-disabled">
								<div><strong>No progress structure configured</strong><p>Configure this version before sending section-level progress from the game.</p></div>
								<Button onClick={() => setProgressStructureEnabled(true)} size="sm" type="button" variant="outline"><Plus size={14}/> Configure progress structure</Button>
							</div>
						)}
					</div>
					<DateField label="Publication date" value={publishedAt} onChange={setPublishedAt} clearable help="Leave blank to save as a draft."/>

				{isProgressStructureEnabled && <EventMappingFields mappings={eventMappings} onChange={setEventMappings} targets={mappingTargets}/>}
			</div>
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={isSaving} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : version ? 'Save version' : publishedAt ? (Date.parse(publishedAt) > Date.now() ? 'Schedule version' : 'Publish version') : 'Create draft'}</Button>
			</div>
			{review && <ActionConfirmation label="Save version" onCancel={() => setReview(undefined)} onConfirm={() => void save(review)}>
				<p>{review.publishedAt ? `Publication: ${formatDateTime(review.publishedAt)}.` : 'Unpublishing this version stops new acquisitions.'}</p>
				{review.runUrl !== version?.runUrl && <p>Runtime: {review.runUrl}</p>}
				<p>Runtime and mapping changes apply to the next launch. Existing licenses keep their expiry dates. Incompatible progress changes require a new schema version.</p>
			</ActionConfirmation>}
		</form>
	);
}

type AdminGameVersionProfile = AdminGameProfile['versionList'][number];
type AdminGamePublicListingProfile = AdminGameVersionProfile['publicListingList'][number];

type AvailabilityState = 'draft' | 'scheduled' | 'live' | 'closed' | 'blocked';

const availabilityLabel: Record<AvailabilityState, string> = {
	draft: 'Draft',
	scheduled: 'Scheduled',
	live: 'Live',
	closed: 'Closed',
	blocked: 'Unavailable',
};

function availabilityState(
	listing: { startAt: string; endAt?: string; publishedAt?: string; available?: boolean; licenseEndAt?: string },
	game: AdminGameProfile,
	version?: AdminGameVersionProfile,
): AvailabilityState {
	const now = Date.now();
	if ((listing.endAt && Date.parse(listing.endAt) <= now) || (listing.licenseEndAt && Date.parse(listing.licenseEndAt) <= now)) return 'closed';
	if (!listing.publishedAt) return 'draft';
	if (Date.parse(listing.publishedAt) > now || Date.parse(listing.startAt) > now) return 'scheduled';
	if (listing.available === false || !isPublished(game.publishedAt) || !isPublished(version?.publishedAt) || !version?.runUrl || gameVersionSupportSuffix(version)) return 'blocked';
	return 'live';
}

function GameReleaseOverview({
	game,
	openNewVersion,
	openAvailability,
	sectionCounts,
}: {
	game: AdminGameProfile;
	openNewVersion: () => void;
	openAvailability: (versionId: string, action?: 'public' | 'section') => void;
	sectionCounts?: { total: number; live: number };
}) {
	const featuredVersion = game.versionList.find((version) => isPublished(version.publishedAt)) ?? game.versionList[0];
	const publicListingCount = game.versionList.reduce((total, version) =>
		total + version.publicListingList.filter((listing) => availabilityState(listing, game, version) === 'live').length, 0);
	const sectionListingCount = sectionCounts?.live;

	return (
		<section className="detail-section game-release-overview" aria-labelledby="game-release-heading">
			<h2 id="game-release-heading">Release and availability</h2>
			<p>{publicListingCount} live public {publicListingCount === 1 ? 'listing' : 'listings'}{sectionListingCount !== undefined && ` · ${sectionListingCount} live section ${sectionListingCount === 1 ? 'assignment' : 'assignments'}`}</p>
			{!featuredVersion ? <>
				<p>Add the first version to configure the runtime and start setting up availability.</p>
				<Button onClick={openNewVersion} size="sm" type="button"><Plus size={14}/> Add a version</Button>
			</> : featuredVersion.publicListingList.length === 0 && sectionCounts?.total === 0 && !game.versionList.some((version) => version.publicListingList.length) ? <>
				<p>Version {featuredVersion.publisherVersion} has been added. Choose where players can get the game.</p>
				<div className="game-workflow-actions">
					<Button onClick={() => openAvailability(featuredVersion.id, 'public')} size="sm" type="button">Create a public listing</Button>
					<Button onClick={() => openAvailability(featuredVersion.id, 'section')} size="sm" type="button" variant="outline">Assign to a section</Button>
				</div>
			</> : <Button onClick={() => openAvailability('')} size="sm" type="button" variant="outline">Manage availability</Button>}
			{featuredVersion && !isPublished(game.publishedAt) && <p>Publish the game before players can acquire it.</p>}
			{featuredVersion && !isPublished(featuredVersion.publishedAt) && <p>Publish version {featuredVersion.publisherVersion} before players can acquire it.</p>}
		</section>
	);
}

function GameAvailability({
	game,
	initialVersionId,
	onGameSaved,
	onSectionSaved,
	sectionReload,
}: {
	game: AdminGameProfile;
	initialVersionId: string;
	onGameSaved: (game: AdminGameProfile) => void;
	onSectionSaved: () => void;
	sectionReload: number;
}) {
	const location = useLocation();
	const [versionId, setVersionId] = useState(initialVersionId);
	const { params, update } = useAdminFilters();
	const sectionSort = getAdminSort(params.get('sectionSort'), gameAvailabilitySortOptions);
	const [kind, setKind] = useState(params.get('kind') ?? '');
	const [status, setStatus] = useState(params.get('status') ?? '');
	const [sectionQuery, setSectionQuery] = useState(params.get('section') ?? '');
	const limit = sectionGamePageSizes[0];
	const savedOffset = Number(params.get('sectionOffset'));
	const [sectionOffset, setSectionOffset] = useState(Number.isSafeInteger(savedOffset) && savedOffset > 0 ? savedOffset : 0);
	const [sectionResult, setSectionResult] = useState<SectionGameListingListResponse>();
	const [sectionError, setSectionError] = useState<string>();
	const [loadingSections, setLoadingSections] = useState(kind !== 'public');
	const [retryKey, setRetryKey] = useState(0);
	const debouncedSectionQuery = useDebouncedSearch(sectionQuery);
	const sectionSearchPending = debouncedSectionQuery !== sectionQuery.trim();
	const [sectionFormOpen, setSectionFormOpen] = useState(location.state?.availabilityAction === 'section');
	const [publicForm, setPublicForm] = useState<{
		version: AdminGameVersionProfile;
		listing?: AdminGamePublicListingProfile;
	} | undefined>(() => {
		const version = game.versionList.find(({ id }) => id === initialVersionId);
		return location.state?.availabilityAction === 'public' && version ? { version } : undefined;
	});
	const [notice, setNotice] = useState('');
	const selectedVersion = game.versionList.find(({ id }) => id === versionId);
	const creationVersion = selectedVersion ?? game.versionList[0];
	const returnParams = new URLSearchParams({ tab: 'availability' });
	if (versionId) returnParams.set('version', versionId);
	if (kind) returnParams.set('kind', kind);
	if (status) returnParams.set('status', status);
	if (sectionQuery.trim()) returnParams.set('section', sectionQuery.trim());
	if (sectionOffset) returnParams.set('sectionOffset', String(sectionOffset));
	if (sectionSort) returnParams.set('sectionSort', sectionSort);
	const backToAvailability = { availabilityPath: `${location.pathname}?${returnParams}`, gameNavigationState: location.state };
	const versionById = new Map(game.versionList.map((version) => [version.id, version]));
	const matches = (id: string, state: AvailabilityState) => (!versionId || versionId === id) && (!status || status === state);
	const publicRows = kind === 'section' || sectionQuery.trim() ? [] : game.versionList.flatMap((version) => version.publicListingList
		.map((listing) => ({ listing, version, state: availabilityState(listing, game, version) }))
		.filter(({ state }) => matches(version.id, state)));
	const sectionRows = kind === 'public' || loadingSections || sectionSearchPending || sectionError ? [] : (sectionResult?.sectionGameListingList ?? []).map((listing) => ({
		listing,
		state: availabilityState(listing, game, versionById.get(listing.gameVersionId)),
	}));
	const sectionListParams = new URLSearchParams({ gameId: game.id });
	if (versionId) sectionListParams.set('gameVersionId', versionId);
	if (status) sectionListParams.set('availability', status);
	if (sectionQuery.trim()) sectionListParams.set('q', sectionQuery.trim());
	if (sectionSort) sectionListParams.set('sort', sectionSort);

	useEffect(() => {
		if (kind === 'public' || sectionSearchPending) return;
		const controller = new AbortController();
		setLoadingSections(true);
		setSectionError(undefined);
		void getSectionGameListingList(debouncedSectionQuery, sectionOffset, '', '', controller.signal, limit, game.id, undefined, {
			gameVersionId: versionId, availability: status, sort: sectionSort,
		}).then((result) => {
			if (!controller.signal.aborted) setSectionResult(result);
		}).catch((error: unknown) => {
			if (!controller.signal.aborted) setSectionError(error instanceof Error ? error.message : 'Section games could not be loaded.');
		}).finally(() => {
			if (!controller.signal.aborted) setLoadingSections(false);
		});
		return () => controller.abort();
	}, [debouncedSectionQuery, game.id, kind, limit, retryKey, sectionOffset, sectionReload, sectionSearchPending, sectionSort, status, versionId]);

	useEffect(() => {
		if (!location.hash.startsWith('#public-listing-')) return;
		const target = document.getElementById(location.hash.slice(1));
		target?.focus({ preventScroll: true });
		target?.scrollIntoView({ block: 'center' });
	}, [location.hash]);

	return (
		<section aria-labelledby="game-availability-heading" className="detail-section game-availability">
			<div className="game-listing-title-row">
				<h2 id="game-availability-heading">Availability</h2>
				{creationVersion && <div className="game-workflow-actions">
					<Button onClick={() => setPublicForm({ version: creationVersion })} size="sm" type="button"><Plus size={14}/> Create public listing</Button>
					<Button onClick={() => setSectionFormOpen((open) => !open)} size="sm" type="button" variant="outline">{sectionFormOpen ? 'Cancel section assignment' : 'Assign to a section'}</Button>
				</div>}
			</div>
			{!creationVersion && <p>Add a version before setting up availability.</p>}
			{sectionFormOpen && creationVersion && <SectionGameListingForm
				gameId={game.id}
				initialGameVersionId={creationVersion.id}
				initialSectionId=""
				institutionId=""
				onCancel={() => setSectionFormOpen(false)}
				onSubmit={async (input) => {
					await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
					setSectionFormOpen(false);
					setNotice('Section assignment saved.');
					onSectionSaved();
				}}
			/>}
			{creationVersion && <div className="game-availability-filters">
				<label>Listing type<select value={kind} onChange={(event) => { setKind(event.target.value); setSectionQuery(''); setSectionOffset(0); }}>
					<option value="">All listing types</option><option value="public">Public listings</option><option value="section">Section games</option>
				</select></label>
				<label>Version<select value={versionId} onChange={(event) => { setVersionId(event.target.value); setSectionOffset(0); }}>
					<option value="">All versions</option>{game.versionList.map((version) => <option key={version.id} value={version.id}>Version {version.publisherVersion}</option>)}
				</select></label>
				<label>Status<select value={status} onChange={(event) => { setStatus(event.target.value); setSectionOffset(0); }}>
					<option value="">All statuses</option>{Object.entries(availabilityLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
				</select></label>
				{kind !== 'public' && <label>Find a section<input type="search" value={sectionQuery} onChange={(event) => { setSectionQuery(event.target.value); setSectionOffset(0); }} placeholder="Section or institution"/></label>}
				{kind !== 'public' && <AdminSortSelect className="" label="Sort section games" options={gameAvailabilitySortOptions} value={sectionSort}
					onChange={(value) => { setSectionOffset(0); update({ sectionSort: value, sectionOffset: '' }, true); }}/>}
			</div>}
			{notice && <p ref={(node) => node?.focus()} role="status" tabIndex={-1}>{notice}</p>}
			{kind !== 'public' && <div className="game-workflow-actions">
				<Link className="back-link" state={{ adminBack: { path: backToAvailability.availabilityPath, state: location.state } }} to={`/section-game-listings?${sectionListParams}`}>Open section games <ChevronRight aria-hidden="true" size={15}/></Link>
			</div>}
			{sectionError && kind !== 'public' && !sectionSearchPending && <div className="inline-error" role="alert">{sectionError}<Button onClick={() => setRetryKey((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
			{kind !== 'public' && (loadingSections || sectionSearchPending) && <p role="status">Loading section games…</p>}
			{creationVersion && !publicRows.length && !sectionRows.length && (kind === 'public' || (sectionResult && !sectionError && !loadingSections && !sectionSearchPending))
				&& <p role="status">No listings match these filters.</p>}
			{kind !== 'public' && sectionResult && (sectionResult.totalItemCount > limit || sectionOffset > 0) &&
				<AdminTablePagination offset={sectionOffset} limit={limit} total={sectionResult.totalItemCount} onOffset={setSectionOffset}
					loading={loadingSections || sectionSearchPending}/>}
			<ul className="game-availability-rows">
				{publicRows.map(({ listing, version, state }) => <li id={`public-listing-${listing.id}`} key={listing.id} tabIndex={-1}>
					<div><strong>Public listing</strong><small>Version {version.publisherVersion}</small></div>
					<div><span className={`game-availability-state state-${state}`}>{availabilityLabel[state]}</span><small>{formatDateTime(listing.startAt)} – {formatDateTime(listing.endAt)}</small></div>
					<div>{listing.priceGroupList.map(({ languageList, price }) => `${languageList.join(', ')}: ${formatPrice(price)}`).join(' · ') || 'No language pricing'}</div>
					<div className="game-workflow-actions">
						<Button onClick={() => setPublicForm({ version, listing })} size="sm" type="button" variant="outline">Edit listing</Button>
					</div>
				</li>)}
				{sectionRows.map(({ listing, state }) => <li key={listing.id}>
					<div><strong>{listing.sectionName}</strong><small>{listing.institution.name} · Version {listing.publisherVersion}</small></div>
					<div><span className={`game-availability-state state-${state}`}>{availabilityLabel[state]}</span><small>{formatDateTime(listing.startAt)} – {formatDateTime(listing.endAt)}</small></div>
					<div>{listing.designatedPayor === 'institution' ? 'Institution pays' : listing.price ? formatPrice(listing.price) : 'Student pays'}</div>
					<Link className="back-link" state={backToAvailability} to={`/section-game-listings/${listing.id}`}>Manage section game <ChevronRight aria-hidden="true" size={15}/></Link>
				</li>)}
			</ul>
			{publicForm && <GameListingForm
				gameId={game.id}
				gameTitle={game.title}
				onCancel={() => setPublicForm(undefined)}
				onSaved={(updatedGame, message) => { onGameSaved(updatedGame); setPublicForm(undefined); setNotice(message); }}
				publicListing={publicForm.listing}
				version={publicForm.version}
				versionOptions={game.versionList}
			/>}
		</section>
	);
}

function GameListingForm({
	gameId,
	gameTitle,
	onCancel,
	onSaved,
	publicListing,
	version: initialVersion,
	versionOptions,
}: {
	gameId: string;
	gameTitle: string;
	onCancel: () => void;
	onSaved: (game: AdminGameProfile, message: string) => void;
	publicListing?: AdminGamePublicListingProfile;
	version: AdminGameVersionProfile;
	versionOptions: AdminGameVersionProfile[];
}) {
	const existingListing = publicListing;
	const [versionId, setVersionId] = useState(initialVersion.id);
	const version = versionOptions.find(({ id }) => id === versionId) ?? initialVersion;
	const terms = existingListing;
	const [dirty, setDirty] = useState(false);
	const [priceGroupFormList, setPriceGroupFormList] = useState(() => terms
		? terms.priceGroupList.map((priceGroup) => ({
			key: priceGroup.id,
			currency: priceGroup.price.currency,
			languages: priceGroup.languageList.join(', '),
			price: (priceGroup.price.minorUnitAmount / 100).toFixed(2),
		}))
		: [{ key: crypto.randomUUID(), currency: 'USD', languages: 'en', price: '' }]);
	const [available, setAvailable] = useState(terms?.available ?? true);
	const [startAt, setStartAt] = useState(toDateTimeInput(existingListing?.startAt ?? new Date(Math.ceil(Date.now() / 60_000) * 60_000).toISOString()));
	const [endAt, setEndAt] = useState(toDateTimeInput(existingListing?.endAt));
	const [publishedAt, setPublishedAt] = useState(toDateTimeInput(existingListing?.publishedAt));
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);

	const [review, setReview] = useState<(() => Promise<void>)>();
	const backToEditRef = useRef<HTMLButtonElement>(null);
	const submitRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (review) backToEditRef.current?.focus();
	}, [review]);

	function returnToEdit() {
		setReview(undefined);
		requestAnimationFrame(() => submitRef.current?.focus());
	}
	const reviewLabel = existingListing ? 'Save listing changes' : Date.parse(publishedAt) > Date.now() ? 'Schedule listing' : 'Publish listing';

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		if (endAt && new Date(endAt) <= new Date(startAt)) {
			setError('Listing end date must be after its start date.');
			return;
		}

		const priceGroupList = priceGroupFormList.map((priceGroup) => ({
			languageList: priceGroup.languages.split(',').map((language) => language.trim()).filter(Boolean),
			price: { currency: priceGroup.currency, minorUnitAmount: Math.round(Number(priceGroup.price) * 100) },
		}));
		if (priceGroupList.some((priceGroup) => priceGroup.languageList.length === 0)) {
			setError('Each price group needs at least one language.');
			return;
		}
		const normalizedLanguageList = priceGroupList.flatMap((priceGroup) => priceGroup.languageList.map((language) => language.toLowerCase()));
		if (new Set(normalizedLanguageList).size !== normalizedLanguageList.length) {
			setError('A language can only appear in one price group.');
			return;
		}
		const message = publicListing ? 'Public listing updated.' : !publishedAt ? 'Public listing draft saved.' : Date.parse(publishedAt) > Date.now()
			? `Public listing scheduled for ${formatDateTime(new Date(publishedAt).toISOString())}.`
			: 'Public listing published.';
		const save = async () => {
			setReview(undefined);
			setSaving(true);
			try {
				if (publicListing) {
					const input: UpdateAdminPublicGameListingInput = {
						gameVersionId: version.id,
						expectedRevision: publicListing.editRevision,
						available,
						endAt: endAt ? toSavedDate(endAt, publicListing.endAt) : null,
						priceGroupList,
						publishedAt: publishedAt ? toSavedDate(publishedAt, publicListing.publishedAt) : null,
						startAt: toSavedDate(startAt, publicListing.startAt),
					};
					onSaved(await updateAdminPublicGameListing(gameId, publicListing.id, input), message);
				} else {
					const input: CreateAdminPublicGameListingInput = {
						available,
						endAt: endAt ? new Date(endAt).toISOString() : undefined,
						gameVersionId: version.id,
						priceGroupList,
						publishedAt: publishedAt ? new Date(publishedAt).toISOString() : undefined,
						startAt: new Date(startAt).toISOString(),
					};
					onSaved(await createAdminPublicGameListing(gameId, input), message);
				}
			} catch (requestError) {
				setError(requestError instanceof Error ? requestError.message : 'Listing could not be saved.');
			} finally {
				setSaving(false);
			}
		};
		if (existingListing || publishedAt) setReview(() => save);
		else await save();
	}

	return (
		<Modal title={review ? reviewLabel : existingListing ? 'Edit public listing' : 'New public listing'}
			closeLabel="Close listing editor" busy={isSaving}
			onClose={() => review ? returnToEdit() : onCancel()}
			discard={dirty && !review ? { message: 'Discard your unsaved listing changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<div className="listing-editor-fields" hidden={Boolean(review)} onChange={() => setDirty(true)} onClick={(event) => {
				if (event.target instanceof Element && event.target.closest('.game-listing-price-group-list button, .admin-date-shortcuts button')) setDirty(true);
			}}>
				<div className="game-listing-version-reference">
					<label>Game version<select value={versionId} onChange={(event) => setVersionId(event.target.value)}>
						{versionOptions.map((option) => <option key={option.id} value={option.id}>Version {option.publisherVersion}{gameVersionSupportSuffix(option)}</option>)}
					</select></label>
				</div>
				<form className="institution-form game-listing-form" onSubmit={handleSubmit}>
					<div className="game-listing-form-intro">
						<strong>Language pricing</strong>
						<p>Group languages that share a price. Each language can belong to one group only.</p>
					</div>
					<div className="game-listing-price-group-list">
						{priceGroupFormList.map((priceGroup, index) => <div className="game-listing-price-group" key={priceGroup.key}>
							<div className="game-listing-price-group-heading">
								<strong>Price group {index + 1}</strong>
								{priceGroupFormList.length > 1 && <Button aria-label={`Remove price group ${index + 1}`} onClick={() => setPriceGroupFormList((current) => current.filter((_, itemIndex) => itemIndex !== index))} size="icon" type="button" variant="outline"><X aria-hidden="true"/></Button>}
							</div>
							<label>Languages<input autoComplete="off" onChange={(event) => setPriceGroupFormList((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, languages: event.target.value } : item))} placeholder="en, en-CA, fr" required value={priceGroup.languages}/><span>Comma-separated language tags, for example en or fr-CA.</span></label>
							<label>Price per learner ({priceGroup.currency})<input min="0" onChange={(event) => setPriceGroupFormList((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, price: event.target.value } : item))} required step="0.01" type="number" value={priceGroup.price}/></label>
						</div>)}
						<Button onClick={() => setPriceGroupFormList((current) => [...current, { key: crypto.randomUUID(), currency: 'USD', languages: '', price: '' }])} size="sm" type="button" variant="outline"><Plus size={14}/> Add price group</Button>
					</div>
					{existingListing && <p className="game-empty-note">Review price changes when ScholArk is connected to a billing or booking system.</p>}
					<div className="institution-form-fields">
						<label className="game-featured-toggle"><input checked={available} onChange={(event) => setAvailable(event.target.checked)} type="checkbox"/><span>Available to acquire</span></label>
						<DateField label="Starts" value={startAt} onChange={setStartAt} required/>
						<DateField label="Ends" value={endAt} onChange={setEndAt} min={startAt} strictlyAfterMin endDate clearable help="Leave blank for no end date."/>
					</div>
					<DateField className="game-listing-publication-field" label="Publication date" value={publishedAt} onChange={setPublishedAt} clearable tomorrowMorning help="Leave blank for a draft. Dates use your local time."/>

					{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
					<div className="institution-form-actions">
						<Button ref={submitRef} disabled={isSaving} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : existingListing ? 'Review changes' : publishedAt ? 'Review publication' : 'Create draft'}</Button>
					</div>
				</form>
			</div>
			{review && <section className="listing-review">
				<p><strong>{gameTitle} · Version {version.publisherVersion}</strong></p>
				<p>{publishedAt ? `Publication: ${formatDateTime(new Date(publishedAt).toISOString())}.` : 'New purchases will be disabled.'} {publishedAt && available ? `Purchasing opens no earlier than ${formatDateTime(new Date(startAt).toISOString())}${endAt ? ` and closes on ${formatDateTime(new Date(endAt).toISOString())}` : ''}.` : ''}</p>
				{existingListing && <p>Existing purchases and pending checkouts retain their original listing terms.</p>}
				<div className="scholark-modal-actions">
					<Button ref={backToEditRef} type="button" variant="outline" onClick={returnToEdit}>Back to edit</Button>
					<Button type="button" onClick={() => void review()}>{reviewLabel}</Button>
				</div>
			</section>}

		</Modal>
	);
}


function toSavedDate(value: string, original?: string): string {
	return original && toDateTimeInput(original) === value ? original : new Date(value).toISOString();
}

function toDateTimeInput(value?: string): string {
	if (!value) {
		return '';
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return '';
	}
	date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
	return date.toISOString().slice(0, 16);
}

function GameForm({
	game,
	initialPublisherId,
	onCancel,
	onSubmit,
	submitLabel,
}: {
	game?: AdminGameProfile;
	initialPublisherId?: string;
	onCancel: () => void;
	onSubmit: (input: CreateAdminGameInput) => Promise<void>;
	submitLabel: string;
}) {
	const [publishers, setPublishers] = useState<Publisher[]>([]);
	const [publisherId, setPublisherId] = useState(game?.publisher.id ?? initialPublisherId ?? '');
	const [title, setTitle] = useState(game?.title ?? '');
	const [slug, setSlug] = useState(game?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(game));
	const [summary, setSummary] = useState(game?.summary ?? '');
	const [description, setDescription] = useState(game?.description ?? '');
	const [featured, setFeatured] = useState(game?.featured ?? false);
	const [publishedAt, setPublishedAt] = useState(toDateTimeInput(game?.publishedAt));
	const [error, setError] = useState<string>();
	const [isLoadingPublishers, setLoadingPublishers] = useState(!game);
	const [isSaving, setSaving] = useState(false);

	useEffect(() => {
		if (game) {
			return;
		}
		const controller = new AbortController();
		getAllPublishers(controller.signal)
			.then((publisherList) => {
				if (controller.signal.aborted) return;
				setPublishers(publisherList);
				setPublisherId((current) => current || initialPublisherId || publisherList[0]?.id || '');
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Publishers could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingPublishers(false);
			});

		return () => controller.abort();
	}, [game, initialPublisherId]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({
				description: description.trim(),
				featured,
				publishedAt: publishedAt ? new Date(publishedAt).toISOString() : undefined,
				publisherId: game?.publisher.id ?? publisherId,
				slug: slug.trim(),
				summary: summary.trim(),
				title: title.trim(),
			});
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Game could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<form className="institution-form" onSubmit={handleSubmit}>
			<div className="institution-form-fields">
				<label>Title<input autoComplete="off" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setTitle(value);
					if (!slugEdited) {
						setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
					}
				}} required value={title}/></label>
				<label>Slug<input aria-label="Game slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				{!game && <label>Publisher<select disabled={isLoadingPublishers} onChange={(event) => setPublisherId(event.target.value)} required value={publisherId}>
					<option disabled value="">Select a publisher</option>
					{publishers.map((publisher) => <option key={publisher.id} value={publisher.id}>{publisher.name}</option>)}
				</select></label>}
				<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
				<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
				<label className="game-featured-toggle"><input checked={featured} onChange={(event) => setFeatured(event.target.checked)} type="checkbox"/><span>Featured game</span></label>
				<DateField label="Publish at" value={publishedAt} onChange={setPublishedAt} clearable/>
			</div>
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={isSaving || isLoadingPublishers || (!game && !publisherId)} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : publishedAt ? (Date.parse(publishedAt) > Date.now() ? 'Schedule game' : 'Publish game') : submitLabel}</Button>
			</div>
		</form>
	);
}
