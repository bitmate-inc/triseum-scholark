import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	ExternalLink,
	FileText,
	Gamepad2,
	Globe,
	Layers,
	Pencil,
	Plus,
	RefreshCw,
	School,
	Search,
	Trash2,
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

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { AdminReviewChanges } from '../../components/admin-review-changes';
import { AdminSortSelect,directorySorting  } from '../../components/admin-sort-select';
import {
	adminTablePageSizes,
	AdminTablePagination,
	useAdminPageSize
} from '../../components/admin-table-pagination';
import { DateField } from '../../components/date-field';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import { availabilityLabels,ListingAvailability } from '../../components/listing-availability';
import {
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
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import { gameAvailabilitySortOptions, getAdminSort } from '../../lib/admin-sort';
import { useEducationCreate } from '../../lib/education-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { SectionGameListingForm, toCreateSectionGameListingInput } from '../section-game-listings/section-game-listing-pages';
import { EventMappingFields, type MappingDraft } from './event-mapping-fields';
import { GameResources, GameVersionAgreement } from './game-documents';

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
	const limit = useAdminPageSize(searchParams.get('limit'));
	const requestedPage = Number(searchParams.get('page'));
	const requestedOffset = Number(searchParams.get('offset'));
	const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 10) ? requestedPage : 1;
	const offset = searchParams.has('offset') && Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : (page - 1) * 10;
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
	const [result, setResult] = useState<AdminListPage<AdminGameListResponse>>();
	const sorting = directorySorting(searchParams, updateListParams, result?.sort, 'name-asc', 'name', 'publisher', 'publication');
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
		getAdminGameList(debouncedSearch, offset, publication, publisherId, controller.signal, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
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
	}, [sorting.requested, offset, limit, publication, publisherId, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;

	return (
		<section className="page-content game-admin-page" aria-labelledby="page-title">
			{back && <Link className="back-link" state={back.state} to={back.path}><ArrowLeft size={15}/> Back</Link>}
			<AdminPageHeading title="Games" description="Manage game versions, availability, and resources.">
				<Button onClick={() => setReloadKey((value) => value + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
				<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add game</Button>
			</AdminPageHeading>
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
			{publisherId && <p className="filter-context">Publisher: {publisher ? <Link to={`/publishers/${publisher.id}`}>{publisher.name}</Link> : 'filtered'} <button onClick={() => updateListParams({ publisherId: '', page: '', offset: '' })} type="button">Clear filter</button></p>}
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search games" onChange={(event) => updateListParams({ q: event.target.value, page: '', offset: '' }, true)} type="search" placeholder="Search games or slugs" value={search}/>
				</label>
				{sorting.select}
				<label className="status-filter"><span>Publication</span><select aria-label="Filter games by publication" onChange={(event) => updateListParams({ publication: event.target.value, page: '', offset: '' })} value={publication}>
					<option value="">All states</option>
					<option value="published">Published</option>
					<option value="scheduled">Scheduled</option>
					<option value="unpublished">Draft</option>
				</select></label>
				{(search || publication || publisherId) && <Button onClick={() => updateListParams({ q: '', publication: '', publisherId: '', page: '', offset: '' })} size="sm" type="button" variant="ghost">Reset filters</Button>}
			</div>
			<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit} requestedLimit={limit}
				total={totalItemCount} onOffset={(value) => updateListParams({ page: '', offset: String(value) })}
				onLimit={(value) => updateListParams({ limit: String(value), page: '', offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame">
					<AdminListStatus loading={isLoading} rowCount={result?.gameList.length} label="games" error={error} onRetry={() => setReloadKey(reloadKey + 1)}/>
					{!isLoading && !error && result?.gameList.length === 0 && <div className="empty-state"><div className="empty-mark"><Gamepad2 size={20}/></div><strong>No games found</strong><p>{search || publication || publisherId ? 'Try another search or reset the filters.' : 'Add a game to start building the catalog.'}</p></div>}
					{result && result.gameList.length > 0 && <EducationTable {...sorting.table} label="Game catalog" records={result.gameList} getId={(game) => game.id} columns={[
						{
							label: 'Game', sort: ['name-asc', 'name-desc'], cell: (game) => <div className="admin-cell-stack">
								<Link className="education-record-link" state={{ listPath, gameListState: navigationState }} to={`/games/${game.id}`}>{game.title}</Link>
								<small>{game.slug}{game.featured ? ' · Featured' : ''}</small>
							</div>
						},
						{
							label: 'Publisher', sort: ['publisher-asc', 'publisher-desc'], cell: (game) => <Link state={{ adminBack: { path: listPath, state: navigationState } }}
								to={`/publishers/${game.publisher.id}`}>{game.publisher.name}</Link>
						},
						{ label: 'Publication', sort: ['publication-asc', 'publication-desc'], cell: (game) => <span className={`publication-state state-${publicationState(game.publishedAt)}`}>{publicationLabel(game.publishedAt)}</span> },
					]}/>}
				</div>
			</AdminTablePagination>
		</section>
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
		<section className="page-content game-admin-page" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state ?? state?.gameListState} to={back?.path ?? listPath}><ArrowLeft aria-hidden="true" size={15}/> {adminReturnLabel(back?.path, 'Back to games')}</Link>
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
	const [versionEditor, setVersionEditor] = useState<
		{ mode: 'create'; template?: AdminGameVersionProfile } | { mode: 'edit'; version: AdminGameVersionProfile }
	>();
	const [versionSearch, setVersionSearch] = useState('');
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
		const fromVersion = pageParams.get('version') || pageParams.get('resourceVersion');
		const versionHash = location.hash.startsWith('#game-version-')
			? location.hash
			: fromVersion ? `#game-version-${encodeURIComponent(fromVersion)}` : '';
		return `?${params}${nextTab === 'versions' ? versionHash : ''}`;
	}

	function openAvailability(versionId: string, action?: 'public' | 'section') {
		navigate(tabPath('availability', versionId), { state: { ...gameNavState, availabilityAction: action } });
	}

	const visibleVersions = currentGame.versionList.filter((version) => version.publisherVersion.toLowerCase().includes(versionSearch.trim().toLowerCase()));
	const skipVersionHashScrollRef = useRef(false);
	const versionIdFromHash = location.hash.startsWith('#game-version-')
		? location.hash.slice('#game-version-'.length)
		: undefined;
	const selectedVersion = currentGame.versionList.find((version) => version.id === versionIdFromHash)
		?? currentGame.versionList[0];
	const resourceVersion = pageParams.get('resourceVersion') ?? '';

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
		if (tab === 'versions' && location.hash === hash) {
			return;
		}
		skipVersionHashScrollRef.current = window.matchMedia('(min-width: 1280px)').matches;
		navigate({
			hash,
			pathname: location.pathname,
			search: tab === 'versions' ? location.search : '?tab=versions',
		}, { state: gameNavState });
	}

	useEffect(() => {
		if (skipVersionHashScrollRef.current) {
			skipVersionHashScrollRef.current = false;
			return;
		}
		const anchorId = location.hash.slice(1);
		if (anchorId.startsWith('game-version-')) {
			const selectedPanel = document.getElementById(anchorId);
			selectedPanel?.scrollIntoView({ block: 'start' });
			selectedPanel?.focus({ preventScroll: true });
		}
	}, [location.hash]);

	async function saveVersion(input: AdminGameVersionFormInput) {
		if (!versionEditor) return;
		if (versionEditor.mode === 'edit') {
			const { id, editRevision } = versionEditor.version;
			setCurrentGame(await updateAdminGameVersion(currentGame.id, id, { ...input, expectedRevision: editRevision }));
			setVersionEditor(undefined);
			return;
		}

		const updatedGame = await createAdminGameVersion(currentGame.id, {
			...input,
			progressStructure: input.progressStructure ?? undefined,
			publishedAt: input.publishedAt ?? undefined,
			supportedUntil: input.supportedUntil ?? undefined,
		});
		const addedVersion = updatedGame.versionList.find((version) =>
			!currentGame.versionList.some((currentVersion) => currentVersion.id === version.id),
		);
		setCurrentGame(updatedGame);
		setVersionEditor(undefined);
		if (addedVersion) {
			setVersionSearch('');
			selectVersion(addedVersion.id);
		}
	}

	return (
		<>
			<div className="detail-heading game-profile-heading">
				<div className="detail-mark"><Gamepad2 aria-hidden="true" size={23}/></div>
				<div><h1 id="page-title">{currentGame.title}</h1><p className="page-description"><Link className="game-profile-publisher" to={`/publishers/${currentGame.publisher.id}`}>{currentGame.publisher.name}</Link></p></div>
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
					<GameReleaseOverview game={currentGame} openNewVersion={() => setVersionEditor({ mode: 'create' })} sectionCounts={sectionCounts}
						versionsPath={tabPath('versions')} availabilityPath={tabPath('availability')} navigationState={gameNavState}
						openAvailability={openAvailability}/>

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
			{tab === 'resources' && <GameResources game={currentGame} initialVersion={resourceVersion} key={`${currentGame.id}:${resourceVersion}`}/>}
			<div hidden={tab !== 'versions'}>
				<div className="game-version-workspace">
					<section aria-labelledby="game-versions-heading" className="game-version-master">
						<div className="game-version-section-heading">
							<h2 id="game-versions-heading">Versions ({currentGame.versionList.length})</h2>
							<Button onClick={() => setVersionEditor({ mode: 'create' })} size="sm" type="button"><Plus size={14}/> Add version</Button>
						</div>

						{currentGame.versionList.length > 5 && <label className="search-field game-version-search"><Search aria-hidden="true" size={16}/><input aria-label="Find a version" onChange={(event) => setVersionSearch(event.target.value)} placeholder="Find a version" type="search" value={versionSearch}/></label>}
						{visibleVersions.length > 0 && <label className="game-version-mobile">Version
							<select value={selectedVersion?.id ?? ''} onChange={(event) => selectVersion(event.target.value)}>
								{!visibleVersions.some((version) => version.id === selectedVersion?.id) && <option value="" disabled>Choose a version</option>}
								{visibleVersions.map((version) => <option key={version.id} value={version.id}>{version.publisherVersion} · {publicationLabel(version.publishedAt)}</option>)}
							</select>
						</label>}
						{currentGame.versionList.length > 0 && <div aria-label="Game versions" className="game-version-master-table" role="group">

							<div className="game-version-row-list">
								{visibleVersions.map((version) => <button aria-pressed={selectedVersion?.id === version.id} className={`game-version-row${selectedVersion?.id === version.id ? ' is-selected' : ''}`} key={version.id} onClick={() => selectVersion(version.id)} type="button">
									<span className="game-version-version-cell"><strong>Version {version.publisherVersion}{gameVersionSupportSuffix(version)}</strong><small>{publicationLabel(version.publishedAt)}</small></span>
									<span className="game-version-listing-count"><strong>{version.publicListingList.length}</strong><small>{version.publicListingList.length === 1 ? 'public listing' : 'public listings'}</small></span>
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
								<Button onClick={() => setVersionEditor({ mode: 'edit', version: selectedVersion })} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit version</Button>
							</div>
						</div>
						<div className="game-version-workflow-actions">
							<Link className="back-link" state={gameNavState} to={tabPath('availability', selectedVersion.id)}><Globe aria-hidden="true" size={15}/> Listings</Link>
							<Button onClick={() => document.getElementById('version-agreement')?.focus()} size="sm" type="button" variant="outline">License agreement</Button>
							<Button aria-controls="version-resources" onClick={() => {
								const panel = document.getElementById('version-resources');
								panel?.focus({ preventScroll: true });
								panel?.scrollIntoView({ block: 'start' });
							}} size="sm" type="button" variant="outline"><FileText aria-hidden="true" size={15}/> Resources</Button>
							{!selectedVersion.publicListingList.length && (versionListingCount?.versionId === selectedVersion.id && versionListingCount.total === 0) && <>
								<Button onClick={() => openAvailability(selectedVersion.id, 'public')} size="sm" type="button">Create a public listing</Button>
								<Button onClick={() => openAvailability(selectedVersion.id, 'section')} size="sm" type="button" variant="outline">Assign to a section</Button>
							</>}
							{isPublished(selectedVersion.publishedAt) && <Button onClick={() => setVersionEditor({ mode: 'create', template: selectedVersion })} size="sm" type="button" variant="outline">Create replacement version</Button>}
						</div>
						<div className="game-version-metadata">
							<div><span>Public listings</span><strong>{selectedVersion.publicListingList.length || 'None'}</strong></div>
							<div><span>Supported through (UTC)</span><strong>{selectedVersion.supportedUntil ?? 'No end date set'}</strong></div>
							<div><span>Runtime</span>{selectedVersion.runUrl ? <a href={selectedVersion.runUrl} rel="noreferrer" target="_blank">Open runtime <ExternalLink size={13}/></a> : <Button className="game-runtime-missing" onClick={() => setVersionEditor({ mode: 'edit', version: selectedVersion })}
								size="sm" type="button" variant="outline">Add browser runtime</Button>}</div>
						</div>
						{tab === 'versions' && <GameVersionAgreement game={currentGame} key={selectedVersion.id} versionId={selectedVersion.id}/>}
						{selectedVersion.description && <p className="game-version-description">{selectedVersion.description}</p>}
						{tab === 'versions' && <GameResources game={currentGame} versionId={selectedVersion.id}/>}
					</section>}
				</div>
			</div>
			{tab === 'availability' && <GameAvailability
				game={currentGame}
				onGameSaved={setCurrentGame}
				onSectionSaved={() => setSectionReload((key) => key + 1)}
				sectionReload={sectionReload}
			/>}
			{versionEditor && <GameVersionForm
				gameTitle={currentGame.title}
				onCancel={() => setVersionEditor(undefined)}
				onSubmit={saveVersion}
				template={versionEditor.mode === 'create' ? versionEditor.template : undefined}
				version={versionEditor.mode === 'edit' ? versionEditor.version : undefined}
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

type ProgressOutlineEntry = {
	section: ProgressSectionDraft;
	index: string;
	depth: number;
	siblingIndex: number;
	siblingCount: number;
};

function projectProgressStructure(sectionList: ProgressSectionDraft[], schemaVersion: number) {
	const outline: ProgressOutlineEntry[] = [];
	const flatSectionList: ProgressSectionDefinition[] = [];
	const indexByDraftId = new Map<string, string>();

	function visit(currentSectionList: ProgressSectionDraft[], parentSectionIndex = '', depth = 0): void {
		currentSectionList.forEach((section, siblingIndex) => {
			const index = parentSectionIndex ? `${parentSectionIndex}.${siblingIndex}` : String(siblingIndex);
			outline.push({ section, index, depth, siblingIndex, siblingCount: currentSectionList.length });
			indexByDraftId.set(section.id, index);
			flatSectionList.push({
				metricList: section.metricList.map((metric) => ({
					key: metric.key.trim(),
					label: metric.label.trim(),
					...(metric.pointsPossible.trim() ? { pointsPossible: Number(metric.pointsPossible) } : {}),
				})),
				sectionIndex: index,
				label: section.label.trim(),
			});
			visit(section.childList, index, depth + 1);
		});
	}

	visit(sectionList);
	const structure: AdminGameProgressStructure = { schemaVersion, sectionList: flatSectionList };
	return { outline, structure, indexByDraftId };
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
	entry: { section, index, siblingIndex, siblingCount },
	active,
	onAddSubsection,
	onMove,
	onRemove,
	onChange,
}: {
	entry: ProgressOutlineEntry;
	active: boolean;
	onAddSubsection: () => void;
	onMove: (offset: -1 | 1) => void;
	onRemove: () => void;
	onChange: (update: Partial<ProgressSectionDraft>) => void;
}) {
	function updateMetric(id: string, update: Partial<ProgressMetricDraft>) {
		onChange({ metricList: section.metricList.map((metric) => metric.id === id ? { ...metric, ...update } : metric) });
	}

	return <section aria-label={`Edit section ${index}`} id={section.id} className="game-progress-section-editor" data-progress-section={section.id} hidden={!active}>
		<header className="game-progress-section-heading">
			<h4><code>{index}</code> {section.label || 'Untitled section'}</h4>
			<div className="game-progress-actions">
				<Button aria-label={`Move section ${index} up`} disabled={siblingIndex === 0} onClick={() => onMove(-1)} size="icon" title="Move up" type="button" variant="outline"><ChevronUp/></Button>
				<Button aria-label={`Move section ${index} down`} disabled={siblingIndex === siblingCount - 1} onClick={() => onMove(1)} size="icon" title="Move down" type="button" variant="outline"><ChevronDown/></Button>
				<Button onClick={onAddSubsection} size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add subsection</Button>
			</div>
		</header>
		<label className="game-progress-section-label"><FormFieldLabel>Section label</FormFieldLabel><input aria-label={`Label for section ${index}`} maxLength={200} required value={section.label}
			onChange={(event) => onChange({ label: event.target.value })}/></label>
		<div className="game-progress-metrics">
			<div className="game-progress-metrics-heading">
				<h5>Metrics <span>{section.metricList.length}</span></h5>
				<Button onClick={() => onChange({ metricList: [...section.metricList, createProgressMetricDraft()] })} size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add metric</Button>
			</div>
			{section.metricList.length === 0
				? <p className="game-progress-empty">No metrics configured.</p>
				: <div className="game-progress-metric-table">
					{section.metricList.map((metric, metricIndex) => <div className="game-progress-metric-row" key={metric.id}>
						<label><FormFieldLabel>Key</FormFieldLabel><input aria-label={`Metric key for section ${index}, row ${metricIndex + 1}`} autoComplete="off" maxLength={120} required value={metric.key}
							onChange={(event) => updateMetric(metric.id, { key: event.target.value })}/></label>
						<label><FormFieldLabel>Label</FormFieldLabel><input aria-label={`Metric label for section ${index}, row ${metricIndex + 1}`} maxLength={200} required value={metric.label}
							onChange={(event) => updateMetric(metric.id, { label: event.target.value })}/></label>
						<label className="game-progress-points">Possible points<input aria-label={`Possible points for section ${index}, row ${metricIndex + 1}`} min="0.01"
							placeholder="Ungraded" step="any" type="number" value={metric.pointsPossible} onChange={(event) => updateMetric(metric.id, { pointsPossible: event.target.value })}/></label>
						<Button aria-label={`Remove metric ${metric.key || metricIndex + 1}`} onClick={() => onChange({ metricList: section.metricList.filter(({ id }) => id !== metric.id) })}
							size="icon" type="button" variant="ghost"><Trash2 aria-hidden="true"/></Button>
					</div>)}
					<p className="game-progress-empty">Leave possible points blank for metrics that don’t count toward grades.</p>
				</div>}
		</div>
		<div className="game-progress-section-footer">
			<Button onClick={onRemove} size="sm" type="button" variant="ghost"><Trash2 aria-hidden="true" size={14}/> Remove section{section.childList.length > 0 ? ' and subsections' : ''}</Button>
		</div>
	</section>;
}

type VersionEditorView = 'details' | 'progress' | 'mappings';
const versionEditorViews: { id: VersionEditorView; label: string }[] = [
	{ id: 'details', label: 'Version details' },
	{ id: 'progress', label: 'Progress structure' },
	{ id: 'mappings', label: 'Event mappings' },
];

type AdminGameVersionFormInput = Omit<CreateAdminGameVersionInput, 'publishedAt' | 'progressStructure' | 'supportedUntil'> & {
	publishedAt?: string | null;
	supportedUntil?: string | null;
	progressStructure?: AdminGameProgressStructure | null;
};

function GameVersionForm({
	gameTitle,
	onCancel,
	onSubmit,
	template,
	version,
}: {
	gameTitle: string;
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
	const { outline, structure: draftStructure, indexByDraftId } = projectProgressStructure(progressSectionList, progressSchemaVersion);
	const [view, setView] = useState<VersionEditorView>('details');
	const [selectedSectionId, setSelectedSectionId] = useState<string>();
	const activeSectionId = outline.find(({ section }) => section.id === selectedSectionId)?.section.id ?? outline[0]?.section.id;
	const activeSectionIndex = activeSectionId ? indexByDraftId.get(activeSectionId) : undefined;
	const outlineRef = useRef<HTMLUListElement>(null);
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
	const mappingTargets = draftStructure.sectionList.map((section, position) => ({
		...section,
		sectionIndex: outline[position]!.section.id,
		label: `${section.label || 'Untitled section'} (${section.sectionIndex})`,
	}));
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);
	const [review, setReview] = useState<AdminGameVersionFormInput>();
	const [dirty, setDirty] = useState(false);
	const publisherVersionRef = useRef<HTMLInputElement>(null);
	const reviewBackRef = useRef<HTMLButtonElement>(null);
	const submitRef = useRef<HTMLButtonElement>(null);
	const title = version ? 'Edit version' : template ? 'Create replacement version' : 'Add version';
	const context = version ? `${gameTitle} · Version ${version.publisherVersion}` : gameTitle;
	const confirmLabel = version ? 'Save version' : Date.parse(publishedAt) > Date.now() ? 'Schedule version' : 'Publish version';

	useEffect(() => {
		if (!version) publisherVersionRef.current?.focus();
	}, [version]);

	useEffect(() => {
		if (review) reviewBackRef.current?.focus();
	}, [review]);

	useEffect(() => {
		if (view !== 'progress') return;
		const list = outlineRef.current;
		const selected = list?.querySelector('[aria-pressed="true"]');
		if (!list || !selected) return;
		const bounds = list.getBoundingClientRect();
		const row = selected.getBoundingClientRect();
		if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
		else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
	}, [activeSectionId, activeSectionIndex, isProgressStructureEnabled, view]);

	function returnToEdit() {
		setReview(undefined);
		requestAnimationFrame(() => submitRef.current?.focus());
	}

	function addSection(parentSectionId?: string) {
		const child = createProgressSectionDraft();
		setProgressSectionList((current) => parentSectionId
			? updateProgressSectionDraftList(current, parentSectionId, (section) => ({ ...section, childList: [...section.childList, child] }))
			: [...current, child]);
		setSelectedSectionId(child.id);
		setDirty(true);
		requestAnimationFrame(() => document.getElementById(child.id)?.querySelector('input')?.focus());
	}

	function updateSections(update: (sections: ProgressSectionDraft[]) => ProgressSectionDraft[]) {
		setProgressSectionList(update);
		setDirty(true);
	}

	function revealInvalidField(form: HTMLFormElement) {
		const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:invalid, select:invalid, textarea:invalid');
		if (!invalid) return false;
		const panel = invalid.closest<HTMLElement>('[data-version-view]');
		const sectionId = invalid.closest<HTMLElement>('[data-progress-section]')?.dataset.progressSection;
		if (panel?.id === 'version-view-progress') setView('progress');
		else if (panel?.id === 'version-view-mappings') setView('mappings');
		else setView('details');
		if (sectionId) setSelectedSectionId(sectionId);
		requestAnimationFrame(() => {
			let disclosure = invalid.closest('details:not([open])');
			while (disclosure) {
				disclosure.setAttribute('open', '');
				disclosure = disclosure.parentElement?.closest('details:not([open])') ?? null;
			}
			invalid.focus();
			invalid.reportValidity();
		});
		return true;
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		if (isSaving || review) return;
		setError(undefined);
		if (revealInvalidField(event.currentTarget)) return;
		const progressStructure = isProgressStructureEnabled
			? draftStructure
			: version ? null : undefined;

		try {
			if (progressStructure) {
				progressStructure.eventMappings = eventMappings.map(({ sectionIndex, eventSchemaVersion, eventType, sectionPath, matchPath, matchValue, metrics, complete }) => {
					const target = mappingTargets.find((section) => section.sectionIndex === sectionIndex);
					if (!target || metrics?.some(({ key }) => !target.metricList.some((metric) => metric.key === key))) {
						throw new Error('Choose a valid section and metric for each event mapping.');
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
		<Modal title={review ? 'Review version changes' : title} description={context}
			className="game-version-modal" closeLabel="Close version editor" busy={isSaving}
			onClose={review ? returnToEdit : onCancel}
			discard={dirty && !review ? { message: 'Discard your unsaved version changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="game-version-dialog-form" hidden={Boolean(review)} noValidate onSubmit={handleSubmit} onChange={() => setDirty(true)}>
				<fieldset className="game-version-editor-fields" disabled={isSaving}>
					<div aria-label="Version editor views" className="game-version-editor-nav" role="group">
						{versionEditorViews.map(({ id, label }) => <button aria-controls={`version-view-${id}`} aria-pressed={view === id}
							key={id} onClick={() => setView(id)} type="button">{label}</button>)}
					</div>
					<div data-version-view id="version-view-details" className="game-version-editor-panel" hidden={view !== 'details'}>
						{template && <p className="game-version-copy-note">Runtime and progress settings were copied from version {template.publisherVersion}. Enter a new publisher version.</p>}
						<section aria-labelledby="version-runtime-heading" className="game-version-editor-group institution-form-fields">
							<h3 id="version-runtime-heading">Version and runtime</h3>
							<label><FormFieldLabel>Publisher version</FormFieldLabel><input ref={publisherVersionRef} autoComplete="off" maxLength={120} required value={publisherVersion} onChange={(event) => setPublisherVersion(event.target.value)}/></label>
							<div className="game-version-runtime-field">
								<label><FormFieldLabel required={Boolean(publishedAt)}>Runtime URL</FormFieldLabel><input aria-describedby="version-runtime-help" autoComplete="url" placeholder="https://games.example.edu/play"
									required={Boolean(publishedAt)} type="url" value={runUrl} onChange={(event) => setRunUrl(event.target.value)}/></label>
								<p id="version-runtime-help">HTTP or HTTPS play URL. Required for publication.</p>
							</div>
							<div className="institution-form-description game-version-description-field">
								<label htmlFor="version-description">Description</label>
								<textarea id="version-description" maxLength={10000} rows={2} value={description} onChange={(event) => setDescription(event.target.value)}/>
							</div>
						</section>
						<section aria-labelledby="version-release-heading" className="game-version-editor-group institution-form-fields">
							<h3 id="version-release-heading">Publication and support</h3>
							<DateField label="Publication date" value={publishedAt} onChange={(value) => { setPublishedAt(value); setDirty(true); }}
								clearable help="Leave blank for a draft."/>
							<DateField label="Supported through (UTC)" value={supportedUntil} onChange={(value) => { setSupportedUntil(value); setDirty(true); }}
								type="date" timeZone="utc" endDate clearable help="Leave blank if support has no end date."/>
						</section>
					</div>
					<section aria-label="Progress structure" data-version-view id="version-view-progress" className="game-version-editor-panel" hidden={view !== 'progress'}>
						{isProgressStructureEnabled ? <>
							<div className="game-progress-settings institution-form-fields">
								<label><FormFieldLabel>Schema version</FormFieldLabel><input min={1} required step={1} type="number" value={progressSchemaVersion}
									onChange={(event) => setProgressSchemaVersion(Math.max(1, Number(event.target.value) || 1))}/></label>
								<Button onClick={() => { setProgressStructureEnabled(false); setDirty(true); }} size="sm" type="button" variant="outline">Remove progress structure</Button>
								<p>Section order sets the indices used by the game.</p>
							</div>
							<div className="game-progress-workspace institution-form-fields">
								<section aria-label="Section outline" className="game-progress-outline">
									<div className="game-progress-outline-heading">
										<h4>Sections <span>{outline.length}</span></h4>
										<Button onClick={() => addSection()} size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add section</Button>
									</div>
									{outline.length > 0 ? <ul ref={outlineRef}>
										{outline.map(({ section, index, depth }) => <li key={section.id} style={{ paddingInlineStart: `${Math.min(depth, 4) * .65}rem` }}>
											<button aria-pressed={section.id === activeSectionId} type="button" onClick={() => setSelectedSectionId(section.id)}>
												<code>{index}</code><span><strong>{section.label || 'Untitled section'}</strong>
													<small>{section.metricList.length} {section.metricList.length === 1 ? 'metric' : 'metrics'}</small></span>
											</button>
										</li>)}
									</ul> : <p className="game-progress-empty">Add a section to define its metrics and subsections.</p>}
								</section>
								{outline.length > 0 && <div className="game-progress-section-panels">
									{outline.map((entry) => {
										const { id } = entry.section;
										return <GameProgressSectionEditor key={id} entry={entry} active={id === activeSectionId}
											onAddSubsection={() => addSection(id)}
											onMove={(offset) => updateSections((current) => moveProgressSectionDraft(current, id, offset))}
											onRemove={() => updateSections((current) => removeProgressSectionDraft(current, id))}
											onChange={(update) => updateSections((current) => updateProgressSectionDraftList(current, id, (section) => ({ ...section, ...update })))}/>;
									})}
								</div>}
							</div>
						</> : <div className="game-progress-disabled">
							<p>Define sections and metrics to record section-level progress.</p>
							<Button onClick={() => { setProgressStructureEnabled(true); setDirty(true); }} size="sm" type="button"><Plus aria-hidden="true" size={14}/> Configure progress structure</Button>
						</div>}
					</section>
					<section aria-label="Event mappings" data-version-view id="version-view-mappings" className="game-version-editor-panel" hidden={view !== 'mappings'}>
						{isProgressStructureEnabled && (outline.length > 0 || eventMappings.length > 0)
							? <EventMappingFields mappings={eventMappings} onChange={(nextMappings) => { setEventMappings(nextMappings); setDirty(true); }} targets={mappingTargets}/>
							: <div className="game-progress-disabled">
								<p>Add a progress section before mapping gameplay events.</p>
								<Button onClick={() => setView('progress')} size="sm" type="button" variant="outline">Go to progress structure</Button>
							</div>}
					</section>
				</fieldset>
				<footer className="admin-editor-footer game-version-editor-footer">
					{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
					<div className="institution-form-actions">
						<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
						<Button ref={submitRef} disabled={isSaving} size="sm" type="submit"><Check aria-hidden="true" size={15}/>
							{isSaving ? 'Saving…' : isPublished(version?.publishedAt) || publishedAt ? 'Review changes' : version ? 'Save version' : 'Create draft'}
						</Button>
					</div>
				</footer>
			</form>
			{review && <section className="game-version-review">
				{version && <AdminReviewChanges fields={[
					['Publisher version', version.publisherVersion, review.publisherVersion],
					['Publication', version.publishedAt ? formatDateTime(version.publishedAt) : 'Draft', review.publishedAt ? formatDateTime(review.publishedAt) : 'Draft'],
					['Runtime URL', version.runUrl, review.runUrl],
				]}/>}
				<dl>
					<div><dt>Publisher version</dt><dd>{review.publisherVersion}</dd></div>
					<div><dt>Publication</dt><dd>{review.publishedAt ? formatDateTime(review.publishedAt) : 'Draft'}</dd></div>
					{review.runUrl !== version?.runUrl && <div><dt>Runtime URL</dt><dd>{review.runUrl ?? 'None'}</dd></div>}
				</dl>
				{!review.publishedAt && <p>Unpublishing this version stops new acquisitions.</p>}
				{version && <p>Runtime and mapping changes apply to the next launch. Existing licenses keep their expiry dates. Incompatible progress changes require a new schema version.</p>}
				<div className="scholark-modal-actions">
					<Button ref={reviewBackRef} type="button" variant="outline" onClick={returnToEdit}>Back to edit</Button>
					<Button type="button" onClick={() => void save(review)}>{confirmLabel}</Button>
				</div>
			</section>}
		</Modal>
	);
}

type AdminGameVersionProfile = AdminGameProfile['versionList'][number];
type AdminGamePublicListingProfile = AdminGameVersionProfile['publicListingList'][number];

function GameReleaseOverview({
	game,
	openNewVersion,
	openAvailability,
	sectionCounts,
	versionsPath,
	availabilityPath,
	navigationState,
}: {
	game: AdminGameProfile;
	openNewVersion: () => void;
	openAvailability: (versionId: string, action?: 'public' | 'section') => void;
	sectionCounts?: { total: number; live: number };
	versionsPath: string;
	availabilityPath: string;
	navigationState: ReturnType<typeof useLocation>['state'];
}) {
	const featuredVersion = game.versionList.find((version) => isPublished(version.publishedAt)) ?? game.versionList[0];
	const browserVersions = game.versionList.filter((version) => version.runUrl).length;
	const publicTotal = game.versionList.reduce((total, version) => total + version.publicListingList.length, 0);
	const publicListingCount = game.versionList.reduce((total, version) =>
		total + version.publicListingList.filter((listing) => listing.availability?.state === 'live').length, 0);

	return (
		<section className="detail-section game-release-overview" aria-labelledby="game-release-heading">
			<h2 id="game-release-heading">Release and availability</h2>
			<div className="game-overview-metrics">
				<Link state={navigationState} to={versionsPath}>
					<span><Layers aria-hidden="true" size={17}/> Versions</span>
					<strong>{game.versionList.length}</strong><small>{browserVersions} with browser runtime</small>
				</Link>
				<Link state={navigationState} to={availabilityPath + '&kind=public'}>
					<span><Globe aria-hidden="true" size={17}/> Public listings</span>
					<strong>{publicTotal}</strong><small>{publicListingCount} live</small>
				</Link>
				<Link state={navigationState} to={availabilityPath + '&kind=section'}>
					<span><School aria-hidden="true" size={17}/> Section assignments</span>
					<strong>{sectionCounts?.total.toLocaleString() ?? '—'}</strong>{sectionCounts && <small>{sectionCounts.live} live</small>}
				</Link>
			</div>
			{!featuredVersion ? <>
				<p>Add the first version to configure the runtime and start setting up availability.</p>
				<Button onClick={openNewVersion} size="sm" type="button"><Plus size={14}/> Add a version</Button>
			</> : featuredVersion.publicListingList.length === 0 && sectionCounts?.total === 0 && !game.versionList.some((version) => version.publicListingList.length) ? <>
				<p>Version {featuredVersion.publisherVersion} has been added. Choose where players can get the game.</p>
				<div className="game-workflow-actions">
					<Button onClick={() => openAvailability(featuredVersion.id, 'public')} size="sm" type="button">Create a public listing</Button>
					<Button onClick={() => openAvailability(featuredVersion.id, 'section')} size="sm" type="button" variant="outline">Assign to a section</Button>
				</div>
			</> : null}
			{featuredVersion && !isPublished(game.publishedAt) && <p>Publish the game before players can acquire it.</p>}
			{featuredVersion && !isPublished(featuredVersion.publishedAt) && <p>Publish version {featuredVersion.publisherVersion} before players can acquire it.</p>}
		</section>
	);
}

function GameAvailability({
	game,
	onGameSaved,
	onSectionSaved,
	sectionReload,
}: {
	game: AdminGameProfile;
	onGameSaved: (game: AdminGameProfile) => void;
	onSectionSaved: () => void;
	sectionReload: number;
}) {
	const location = useLocation();
	const { params, update } = useAdminFilters();
	const sectionSort = getAdminSort(params.get('sectionSort'), gameAvailabilitySortOptions);
	const versionId = params.get('version') ?? '';
	const kind = params.get('kind') ?? '';
	const status = params.get('status') ?? '';
	const sectionQuery = params.get('section') ?? '';
	const limit = adminTablePageSizes[0];
	const savedOffset = Number(params.get('sectionOffset'));
	const sectionOffset = Number.isSafeInteger(savedOffset) && savedOffset > 0 ? savedOffset : 0;
	const [sectionResult, setSectionResult] = useState<AdminListPage<SectionGameListingListResponse>>();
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
		const version = game.versionList.find(({ id }) => id === versionId);
		return location.state?.availabilityAction === 'public' && version ? { version } : undefined;
	});
	const [notice, setNotice] = useState('');
	const selectedVersion = game.versionList.find(({ id }) => id === versionId);
	const creationVersion = selectedVersion ?? game.versionList[0];
	const backToAvailability = { availabilityPath: location.pathname + location.search, gameNavigationState: location.state };
	const matches = (id: string, state?: string) => (!versionId || versionId === id) && (!status || status === state);
	const publicRows = kind === 'section' || sectionQuery.trim() ? [] : game.versionList.flatMap((version) => version.publicListingList
		.map((listing) => ({ listing, version, state: listing.availability?.state }))
		.filter(({ state }) => matches(version.id, state)));
	const sectionRows = kind === 'public' ? [] : sectionResult?.sectionGameListingList ?? [];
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
			if (!controller.signal.aborted) setSectionResult({ ...result, offset: sectionOffset, limit, sort: sectionSort });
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
				<label>Listing type<select aria-label="Listing type" value={kind} onChange={(event) => update({ kind: event.target.value, section: '', sectionOffset: '' })}>
					<option value="">All listing types</option><option value="public">Public listings</option><option value="section">Section assignments</option>
				</select></label>
				<label>Version<select aria-label="Version" value={versionId} onChange={(event) => update({ version: event.target.value, sectionOffset: '' })}>
					<option value="">All versions</option>{game.versionList.map((version) => <option key={version.id} value={version.id}>Version {version.publisherVersion}</option>)}
				</select></label>
				<label>Status<select aria-label="Status" value={status} onChange={(event) => update({ status: event.target.value, sectionOffset: '' })}>
					<option value="">All statuses</option>{Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
				</select></label>
				{kind !== 'public' && <label>Find a section<input type="search" value={sectionQuery} onChange={(event) => update({ section: event.target.value, sectionOffset: '' }, true)} placeholder="Section or institution"/></label>}
				{kind !== 'public' && <AdminSortSelect className="" label="Sort sections" options={gameAvailabilitySortOptions} value={sectionResult?.sort ?? sectionSort}
					onChange={(value) => update({ sectionSort: value, sectionOffset: '' }, true)}/>}
			</div>}
			{notice && <p className="admin-save-notice" ref={(node) => node?.focus()} role="status" tabIndex={-1}>{notice}</p>}
			{creationVersion && kind !== 'section' && !sectionQuery.trim() && <section className="game-availability-group" aria-labelledby="public-availability-heading">
				<div className="game-availability-group-heading">
					<h3 id="public-availability-heading"><Globe aria-hidden="true" size={17}/> Public listings</h3>
					<span>{publicRows.length}</span>
				</div>
				{publicRows.length === 0 && <p className="game-panel-empty">No public listings match these filters.</p>}
				{publicRows.length > 0 && <ul aria-label="Public listings" className="game-availability-rows">
					{publicRows.map(({ listing, version }) => <li id={`public-listing-${listing.id}`} className={location.hash === `#public-listing-${listing.id}` ? 'is-targeted' : undefined} key={listing.id} tabIndex={-1}>
						<div><strong>Version {version.publisherVersion}</strong><small>{publicationLabel(listing.publishedAt)}</small></div>
						<div><ListingAvailability availability={listing.availability} gameId={game.id} versionId={version.id}/><small>{formatDateTime(listing.startAt)} – {formatDateTime(listing.endAt)}</small></div>
						<div>{listing.priceGroupList.map(({ languageList, price }) => <span className="game-availability-price" key={languageList.join(',')}>
							<strong>{formatPrice(price)}</strong> <small>{languageList.join(', ')}</small>
						</span>)}{listing.priceGroupList.length === 0 && <small>No language pricing</small>}</div>
						<div className="game-workflow-actions"><Button onClick={() => setPublicForm({ version, listing })} size="sm" type="button" variant="outline">Edit listing</Button></div>
					</li>)}
				</ul>}
			</section>}
			{creationVersion && kind !== 'public' && <section className="game-availability-group admin-list-region" aria-labelledby="section-availability-heading">
				<div className="game-availability-group-heading">
					<h3 id="section-availability-heading"><School aria-hidden="true" size={17}/> Section assignments</h3>
					{sectionResult && <span>{sectionResult.totalItemCount}</span>}
					<Link className="back-link" state={{ adminBack: { path: backToAvailability.availabilityPath, state: location.state } }} to={`/section-game-listings?${sectionListParams}`}>Open section games <ChevronRight aria-hidden="true" size={15}/></Link>
				</div>
				<AdminListStatus loading={loadingSections || sectionSearchPending} rowCount={sectionResult ? sectionRows.length : undefined}
					label="section assignments" error={sectionError} onRetry={() => setRetryKey((key) => key + 1)}/>
				{sectionResult && !sectionRows.length && !sectionError && !loadingSections && !sectionSearchPending &&
					<p className="game-panel-empty">{sectionQuery || status || versionId ? 'No section assignments match these filters.' : 'No section assignments yet.'}</p>}
				{sectionRows.length > 0 && <ul aria-label="Section assignments" className="game-availability-rows">
					{sectionRows.map((listing) => <li key={listing.id}>
						<div><strong>{listing.sectionName}</strong><small>{listing.institution.name} · Version {listing.publisherVersion}</small><small>{publicationLabel(listing.publishedAt)}</small></div>
						<div><ListingAvailability availability={listing.availability} gameId={game.id} versionId={listing.gameVersionId} listingPath={`/section-game-listings/${listing.id}`}/><small>{formatDateTime(listing.startAt)} – {formatDateTime(listing.endAt)}</small></div>
						<div>{listing.price && <strong>{formatPrice(listing.price)}</strong>}<small>{listing.designatedPayor === 'institution' ? 'Institution pays' : 'Student pays'}</small></div>
						<Link className="back-link" state={backToAvailability} to={`/section-game-listings/${listing.id}`}>Manage assignment <ChevronRight aria-hidden="true" size={15}/></Link>
					</li>)}
				</ul>}
				{sectionResult && (sectionResult.totalItemCount > limit || sectionResult.offset > 0 || sectionOffset > 0) &&
					<AdminTablePagination offset={sectionResult.offset} limit={limit} total={sectionResult.totalItemCount}
						onOffset={(offset) => update({ sectionOffset: offset ? String(offset) : '' })}
						loading={loadingSections || sectionSearchPending || Boolean(sectionError)}/>}
			</section>}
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
		if (review) {
			backToEditRef.current?.closest('.scholark-modal-content')?.scrollTo({ top: 0 });
			backToEditRef.current?.focus({ preventScroll: true });
		}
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

	function addPriceGroup() {
		setDirty(true);
		setPriceGroupFormList((current) => [...current, { key: crypto.randomUUID(), currency: 'USD', languages: '', price: '' }]);
	}

	function removePriceGroup(key: string) {
		setDirty(true);
		setPriceGroupFormList((current) => current.filter((group) => group.key !== key));
	}

	function updatePriceGroup(key: string, field: 'languages' | 'price', value: string) {
		setPriceGroupFormList((current) => current.map((group) => group.key === key ? { ...group, [field]: value } : group));
	}

	function formatListingDate(value: string) {
		return formatDateTime(new Date(value).toISOString());
	}

	const publication = !publishedAt ? 'Draft' : Date.parse(publishedAt) > Date.now() ? 'Scheduled' : 'Published';

	return (
		<Modal title={review ? 'Review public listing' : existingListing ? 'Edit public listing' : 'New public listing'}
			description={gameTitle} className="public-listing-modal" closeLabel="Close listing editor" busy={isSaving}
			onClose={() => review ? returnToEdit() : onCancel()}
			discard={dirty && !review ? { message: 'Discard your unsaved listing changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="public-listing-editor" hidden={Boolean(review)} onSubmit={handleSubmit} onChange={() => setDirty(true)}>
				<div className="public-listing-editor-body">
					<div className="public-listing-version">
						<label>Game version<select value={versionId} onChange={(event) => setVersionId(event.target.value)}>
							{versionOptions.map((option) => <option key={option.id} value={option.id}>Version {option.publisherVersion}{gameVersionSupportSuffix(option)}</option>)}
						</select></label>
					</div>
					<div className="public-listing-editor-grid">
						<section className="admin-listing-panel" aria-labelledby="public-listing-pricing-title">
							<div className="admin-listing-panel-heading">
								<h3 id="public-listing-pricing-title">Language pricing</h3>
								<Button onClick={addPriceGroup} size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add price group</Button>
							</div>
							<p id="public-listing-language-help" className="public-listing-help">Enter comma-separated language tags. Each language can appear in one group.</p>
							<div className="public-listing-price-groups">
								{priceGroupFormList.map((priceGroup, index) => <div className="public-listing-price-group" key={priceGroup.key} role="group" aria-label={`Price group ${index + 1}`}>
									<div className="admin-listing-panel-heading">
										<strong>Price group {index + 1}</strong>
										{priceGroupFormList.length > 1 && <Button aria-label={`Remove price group ${index + 1}`} onClick={() => removePriceGroup(priceGroup.key)}
											size="icon" type="button" variant="ghost"><Trash2 aria-hidden="true" size={16}/></Button>}
									</div>
									<div className="public-listing-price-fields">
										<label><FormFieldLabel>Languages</FormFieldLabel><input aria-describedby="public-listing-language-help" autoComplete="off" placeholder="en, en-CA, fr"
											onChange={(event) => updatePriceGroup(priceGroup.key, 'languages', event.target.value)} required value={priceGroup.languages}/></label>
										<label><FormFieldLabel>Price per learner ({priceGroup.currency})</FormFieldLabel><input min="0.01" onChange={(event) => updatePriceGroup(priceGroup.key, 'price', event.target.value)}
											required step="0.01" type="number" value={priceGroup.price}/></label>
									</div>
								</div>)}
							</div>
							{existingListing && <p className="public-listing-help">Review price changes when ScholArk is connected to a billing or booking system.</p>}
						</section>
						<div className="public-listing-schedule">
							<section className="admin-listing-panel" aria-labelledby="public-listing-window-title">
								<h3 id="public-listing-window-title">Availability</h3>
								<label className="public-listing-toggle"><input checked={available} onChange={(event) => setAvailable(event.target.checked)} type="checkbox"/>
									<span>Available to acquire</span>
								</label>
								<DateField label="Starts" value={startAt} onChange={setStartAt} required/>
								<DateField label="Ends" value={endAt} onChange={setEndAt} min={startAt} strictlyAfterMin endDate clearable help="Leave blank for no end date."/>
							</section>
							<section className="admin-listing-panel" aria-labelledby="public-listing-publication-title">
								<h3 id="public-listing-publication-title">Publication</h3>
								<DateField label="Publication date" value={publishedAt} onChange={setPublishedAt} clearable tomorrowMorning help="Leave blank for a draft."/>
							</section>
						</div>
					</div>
				</div>
				<footer className="admin-editor-footer public-listing-actions">
					{error && <div className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</div>}
					<div className="scholark-modal-actions">
						<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
						<Button ref={submitRef} disabled={isSaving} size="sm" type="submit"><Check aria-hidden="true" size={14}/>{isSaving ? 'Saving…' : existingListing ? 'Review changes' : publishedAt ? 'Review publication' : 'Create draft'}</Button>
					</div>
				</footer>
			</form>
			{review && <section aria-label="Public listing review" className="admin-listing-review">
				<div className="public-listing-editor-body">
					{existingListing && <AdminReviewChanges fields={[
						['Version', initialVersion.publisherVersion, version.publisherVersion],
						['Starts', formatDateTime(existingListing.startAt), formatListingDate(startAt)],
						['Ends', formatDateTime(existingListing.endAt), endAt ? formatListingDate(endAt) : 'No end date'],
						['Publication', existingListing.publishedAt ? formatDateTime(existingListing.publishedAt) : 'Draft', publishedAt ? formatListingDate(publishedAt) : 'Draft'],
						['Available to acquire', existingListing.available ? 'Yes' : 'No', available ? 'Yes' : 'No'],
						['Language pricing', existingListing.priceGroupList.map((group) => group.languageList.join(', ') + ' · ' + formatPrice(group.price)).join(' / '),
							priceGroupFormList.map((group) => group.languages + ' · ' + formatPrice({ currency: group.currency, minorUnitAmount: Math.round(Number(group.price) * 100) })).join(' / ')],
					]}/>}
					<section className="admin-listing-panel" aria-labelledby="public-listing-review-details">
						<h3 id="public-listing-review-details">Listing details</h3>
						<dl className="admin-listing-review-facts">
							<div><dt>Game version</dt><dd>{version.publisherVersion}</dd></div>
							<div><dt>Publication</dt><dd><span>{publication}</span>{publishedAt && <small>{formatListingDate(publishedAt)}</small>}</dd></div>
							<div><dt>Available to acquire</dt><dd>{publishedAt && available ? 'Enabled' : 'Disabled'}</dd></div>
							<div><dt>Starts</dt><dd>{formatListingDate(startAt)}</dd></div>
							<div><dt>Ends</dt><dd>{endAt ? formatListingDate(endAt) : 'No end date'}</dd></div>
						</dl>
					</section>
					<section className="admin-listing-panel" aria-labelledby="public-listing-review-pricing">
						<h3 id="public-listing-review-pricing">Language pricing</h3>
						<dl className="public-listing-review-prices">
							{priceGroupFormList.map(({ key, languages, currency, price }) => <div key={key}>
								<dt>{languages.split(',').map((language) => language.trim()).filter(Boolean).join(', ')}</dt>
								<dd>{formatPrice({ currency, minorUnitAmount: Math.round(Number(price) * 100) })}</dd>
							</div>)}
						</dl>
						{existingListing && <p className="public-listing-help">Existing purchases and pending checkouts retain their original listing terms.</p>}
					</section>
				</div>
				<footer className="admin-editor-footer public-listing-actions">
					<div className="scholark-modal-actions">
						<Button ref={backToEditRef} size="sm" type="button" variant="outline" onClick={returnToEdit}>Back to edit</Button>
						<Button size="sm" type="button" onClick={() => void review()}>{reviewLabel}</Button>
					</div>
				</footer>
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
	const [dirty, setDirty] = useState(false);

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

	const submitHelp = isLoadingPublishers ? 'Loading publishers…'
		: !game && !publisherId && !error ? 'Select a publisher to continue.' : undefined;

	return (
		<Modal title={game ? 'Edit game' : 'Add game'} closeLabel="Close game editor" onClose={onCancel} busy={isSaving}
			className="course-editor-modal" discard={dirty ? { message: 'Discard your unsaved game changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="institution-form" onChange={() => setDirty(true)} onSubmit={handleSubmit}>
				<div className="institution-form-fields">
					<label><FormFieldLabel>Title</FormFieldLabel><input autoComplete="off" maxLength={160} onChange={(event) => {
						const value = event.target.value;
						setTitle(value);
						if (!slugEdited) {
							setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
						}
					}} required value={title}/></label>
					<label><FormFieldLabel>Slug</FormFieldLabel><input aria-label="Game slug" maxLength={160} onChange={(event) => {
						setSlugEdited(true);
						setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
					}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
					{!game && <label><FormFieldLabel>Publisher</FormFieldLabel><select disabled={isLoadingPublishers} onChange={(event) => setPublisherId(event.target.value)} required value={publisherId}>
						<option disabled value="">{isLoadingPublishers ? 'Loading publishers…' : 'Select a publisher'}</option>
						{publishers.map((publisher) => <option key={publisher.id} value={publisher.id}>{publisher.name}</option>)}
					</select></label>}
					<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
					<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
					<label className="game-featured-toggle"><input checked={featured} onChange={(event) => setFeatured(event.target.checked)} type="checkbox"/><span>Featured game</span></label>
					<DateField label="Publish at" value={publishedAt} onChange={(value) => { setPublishedAt(value); setDirty(true); }} clearable/>
				</div>
				<footer className="admin-editor-footer">
					{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
					{submitHelp && <p className="admin-editor-help" id="game-submit-help" role="status">{submitHelp}</p>}
					<div className="institution-form-actions">
						<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
						<Button aria-describedby={submitHelp ? 'game-submit-help' : undefined} disabled={isSaving || isLoadingPublishers || (!game && !publisherId)} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : publishedAt ? (Date.parse(publishedAt) > Date.now() ? 'Schedule game' : 'Publish game') : submitLabel}</Button>
					</div>
				</footer>
			</form>
		</Modal>
	);
}
