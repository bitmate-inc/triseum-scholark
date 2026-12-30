import { Button, buttonVariants } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Building2,
	Check,
	ChevronDown,
	ChevronRight,
	ExternalLink,
	Gamepad2,
	Mail,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Users,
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
	useParams
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { directorySorting } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	createPublisher,
	type CreatePublisherInput,
	getPublisher,
	getPublisherList,
	linkPublisherMember,
	type PublisherListResponse,
	type PublisherProfile,
	updatePublisher,
} from '../../lib/admin-api';
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { PublisherAgreements } from '../games/game-documents';


const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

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

export function PublisherListPage() {
	const navigate = useNavigate();
	const { params, update, offset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const limit = useAdminPageSize(params.get('limit'));
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [result, setResult] = useState<AdminListPage<PublisherListResponse>>();
	const sorting = directorySorting(params, update, result?.sort, 'name-asc', 'name');
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getPublisherList(debouncedSearch, offset, controller.signal, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Publishers could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [sorting.requested, offset, limit, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	return (
		<section className="page-content publisher-admin-page" aria-labelledby="page-title">
			<AdminPageHeading title="Publishers" description="Manage publisher profiles, game catalogs, and portal access.">
				<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add publisher</Button>
				<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
			</AdminPageHeading>
			<div className="table-toolbar education-table-toolbar">
				<label className="search-field"><Search aria-hidden="true" size={17}/>
					<input aria-label="Search publishers" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
						placeholder="Search publishers" type="search" value={search}/>
				</label>
				{sorting.select}
				{search && <Button onClick={() => update({ q: '', offset: '' }, true)} size="sm" type="button" variant="ghost">Clear search</Button>}
			</div>
			<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
				requestedLimit={limit} total={totalItemCount} onOffset={(next) => update({ offset: next ? String(next) : '' })}
				onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame publisher-list-table">
					<AdminListStatus loading={isLoading} rowCount={result?.publisherList.length} label="publishers" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
					{!isLoading && !error && result?.publisherList.length === 0 && <div className="empty-state"><div className="empty-mark"><Building2 aria-hidden="true" size={20}/></div>
						<strong>{search ? 'No matching publishers' : 'No publishers yet'}</strong>
					</div>}
					{result && result.publisherList.length > 0 && <EducationTable {...sorting.table} label="Publishers" records={result.publisherList} getId={(publisher) => publisher.id} columns={[
						{
							label: 'Publisher', sort: ['name-asc', 'name-desc'], cell: (publisher) => <div className="publisher-table-identity">
								<span className="institution-row-mark"><Building2 aria-hidden="true" size={16}/></span>
								<Link className="education-record-link" state={fromHere} to={`/publishers/${publisher.id}`}>{publisher.name}</Link>
							</div>
						},
						{ label: 'Slug', cell: (publisher) => <span className="publisher-table-slug">{publisher.slug}</span> },
						{ label: 'Website', cell: (publisher) => <PublisherWebsite url={publisher.websiteUrl}/> },
					]}/>}
				</div>
			</AdminTablePagination>
			{isCreateOpen && <PublisherForm onCancel={() => setCreateOpen(false)} onSubmit={async (input) => {
				const publisher = await createPublisher(input);
				setCreateOpen(false);
				navigate(`/publishers/${publisher.id}`, { state: fromHere });
			}}/>}
		</section>
	);
}

function PublisherWebsite({ url }: { url?: string }) {
	if (!url) return <span className="education-muted">Not provided</span>;
	return <a className="game-document-link" href={url} rel="noreferrer" target="_blank" title={url}>
		{URL.canParse(url) ? new URL(url).hostname : url} <ExternalLink aria-hidden="true" size={13}/>
	</a>;
}

export function PublisherDetailPage() {
	const { id = '' } = useParams();
	const { back } = useAdminNavigation();
	const [publisher, setPublisher] = useState<PublisherProfile>();
	const [error, setError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setPublisher(undefined);
		setError(undefined);
		getPublisher(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setPublisher(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Publisher details could not be loaded.');
			});

		return () => controller.abort();
	}, [id, reload]);

	return (
		<section className="page-content publisher-admin-page" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state} to={back?.path ?? '/publishers'}><ArrowLeft aria-hidden="true" size={15}/> {adminReturnLabel(back?.path, 'Back to publishers')}</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReload((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
			{!error && !publisher && <div className="detail-loading" role="status">Loading publisher...</div>}
			{publisher && <PublisherDetails publisher={publisher}/>}
		</section>
	);
}

const publisherTabs = [
	['overview', 'Overview'],
	['games', 'Games'],
	['access', 'Portal access'],
	['agreements', 'Agreements'],
] as const;

function PublisherDetails({ publisher }: { publisher: PublisherProfile }) {
	const [currentPublisher, setCurrentPublisher] = useState(publisher);
	const { search, state } = useLocation();
	const requestedTab = new URLSearchParams(search).get('tab');
	const tab = publisherTabs.find(([value]) => value === requestedTab)?.[0] ?? 'overview';
	const [isEditing, setEditing] = useState(false);
	const publishedCount = currentPublisher.gameList.filter((game) => publicationState(game.publishedAt) === 'published').length;

	return <>
		<header className="detail-heading publisher-profile-heading">
			<div className="detail-mark"><Building2 aria-hidden="true" size={22}/></div>
			<div><h1 id="page-title">{currentPublisher.name}</h1></div>
			<Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil aria-hidden="true" size={14}/> Edit publisher</Button>
		</header>
		<nav aria-label="Publisher workspace" className="game-workflow-tabs">
			{publisherTabs.map(([value, label]) => <Link aria-current={tab === value ? 'page' : undefined} key={value} state={state} to={`?tab=${value}`}>{label}</Link>)}
		</nav>
		{tab === 'overview' && <>
			<div className="game-overview-metrics publisher-overview-metrics">
				<Link state={state} to="?tab=games"><span><Gamepad2 aria-hidden="true" size={17}/> Games</span>
					<strong>{currentPublisher.gameList.length.toLocaleString()}</strong><small>{publishedCount.toLocaleString()} published</small>
				</Link>
				<Link state={state} to="?tab=access"><span><Users aria-hidden="true" size={17}/> Portal access</span>
					<strong>{(currentPublisher.memberList?.length ?? 0).toLocaleString()}</strong><small>Linked accounts</small>
				</Link>
			</div>
			<section className="detail-section" aria-labelledby="publisher-profile-title">
				<h2 id="publisher-profile-title">Publisher profile</h2>
				<dl className="detail-grid">
					<div><dt>Slug</dt><dd>{currentPublisher.slug}</dd></div>
					<div><dt>Website</dt><dd><PublisherWebsite url={currentPublisher.websiteUrl}/></dd></div>
				</dl>
			</section>
		</>}
		{tab === 'games' && <PublisherGames publisher={currentPublisher}/>}
		{tab === 'access' && <PublisherAccess publisher={currentPublisher} onSaved={setCurrentPublisher}/>}
		{tab === 'agreements' && <PublisherAgreements publisherId={currentPublisher.id} publisherName={currentPublisher.name}/>}
		{isEditing && <PublisherForm publisher={currentPublisher} onCancel={() => setEditing(false)} onSubmit={async (input) => {
			setCurrentPublisher(await updatePublisher(currentPublisher.id, input));
			setEditing(false);
		}}/>}
	</>;
}

function PublisherGames({ publisher }: { publisher: PublisherProfile }) {
	const { fromHere } = useAdminNavigation();
	const gamesPath = `/games?publisherId=${encodeURIComponent(publisher.id)}`;
	const { params, update } = useAdminFilters();
	const search = params.get('gameQuery') ?? '';
	const publication = params.get('gamePublication') ?? '';
	const query = search.trim().toLowerCase();
	const games = publisher.gameList.filter((game) =>
		(!publication || publicationState(game.publishedAt) === publication) &&
		[game.title, game.slug, game.summary].some((value) => value?.toLowerCase().includes(query)));
	return <section aria-labelledby="publisher-games-title">
		<div className="education-list-heading">
			<h2 id="publisher-games-title">Games</h2>
			<div className="institution-heading-actions">
				<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} state={fromHere} to={gamesPath}>View catalog <ChevronRight aria-hidden="true" size={15}/></Link>
				<Link className={buttonVariants({ size: 'sm' })} state={fromHere} to={`${gamesPath}&create=1`}><Plus aria-hidden="true" size={15}/> Create game</Link>
			</div>
		</div>
		{publisher.gameList.length > 0 && <div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={16}/>
				<input aria-label="Search publisher games" onChange={(event) => update({ gameQuery: event.target.value }, true)} placeholder="Search games" type="search" value={search}/>
			</label>
			<label className="status-filter">Publication<select aria-label="Filter publisher games by publication" value={publication} onChange={(event) => update({ gamePublication: event.target.value })}>
				<option value="">All states</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="unpublished">Draft</option>
			</select></label>
		</div>}
		<div className="table-frame publisher-games-table">
			{games.length === 0 ? <div className="empty-state"><div className="empty-mark"><Gamepad2 aria-hidden="true" size={20}/></div>
				<strong>{publisher.gameList.length ? 'No matching games' : 'No games yet'}</strong>
			</div> : <EducationTable label="Publisher games" records={games} getId={(game) => game.id} columns={[
				{
					label: 'Game', cell: (game) => <div className="publisher-table-identity">
						<span className="institution-row-mark"><Gamepad2 aria-hidden="true" size={16}/></span>
						<div><Link className="education-record-link" state={fromHere} to={`/games/${game.id}`}>{game.title}</Link><small>{game.slug}</small></div>
					</div>
				},
				{ label: 'Publication', cell: (game) => <span className={`publication-state state-${publicationState(game.publishedAt)}`}>{publicationLabel(game.publishedAt)}</span> },
				{
					label: 'Versions', cell: (game) => game.gameVersionList.length > 0 ? <details className="publisher-game-versions">
						<summary><ChevronDown aria-hidden="true" size={15}/>{game.gameVersionList.length} {game.gameVersionList.length === 1 ? 'version' : 'versions'}</summary>
						<ul>{game.gameVersionList.map((version) => <li key={version.id}>
							<Link state={fromHere} to={`/games/${game.id}?tab=versions#game-version-${version.id}`}>{version.publisherVersion}{gameVersionSupportSuffix(version)}</Link>
							<small>{publicationLabel(version.publishedAt)}</small>
						</li>)}</ul>
					</details> : <span className="education-muted">No versions</span>
				},
				{ label: 'Browser runtimes', cell: (game) => game.gameVersionList.filter((version) => version.runUrl).length },
			]}/>}
		</div>
	</section>;
}

function PublisherAccess({ publisher, onSaved }: { publisher: PublisherProfile; onSaved: (publisher: PublisherProfile) => void }) {
	const { fromHere } = useAdminNavigation();
	const members = publisher.memberList ?? [];
	const [isOpen, setOpen] = useState(false);
	const [email, setEmail] = useState('');
	const [review, setReview] = useState(false);
	const [isSaving, setSaving] = useState(false);
	const [error, setError] = useState<string>();
	const [message, setMessage] = useState<string>();

	const emailRef = useRef<HTMLInputElement>(null);
	const backToEditRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (isOpen) (review ? backToEditRef.current : emailRef.current)?.focus();
	}, [isOpen, review]);

	function open() {
		setEmail('');
		setError(undefined);
		setReview(false);
		setOpen(true);
	}

	async function save() {
		setError(undefined);
		setSaving(true);
		try {
			const linkedEmail = email.trim();
			setMessage(await linkPublisherMember(publisher.id, linkedEmail));
			setOpen(false);
			try {
				onSaved(await getPublisher(publisher.id));
			} catch {
				setMessage(`Linked ${linkedEmail}. Refresh to see the updated member list.`);
			}
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Publisher account could not be linked.');
		} finally {
			setSaving(false);
		}
	}

	return <section aria-labelledby="publisher-access-title">
		<div className="education-list-heading">
			<h2 id="publisher-access-title">Linked accounts <span className="publisher-count">{members.length.toLocaleString()}</span></h2>
			<Button disabled={isSaving} onClick={open} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Link account</Button>
		</div>
		{message && <p className="publisher-access-notice" role="status">{message}</p>}
		<div className="table-frame publisher-members-table">
			{members.length ? <EducationTable label="Publisher accounts" records={members} getId={(member) => member.id} columns={[
				{
					label: 'Account email', cell: (member) => <div className="publisher-table-identity">
						<span className="institution-row-mark"><Mail aria-hidden="true" size={16}/></span>
						<Link className="education-record-link" state={fromHere} to={`/users/${member.id}`}>{member.email}</Link>
					</div>
				},
			]}/> : <div className="empty-state"><div className="empty-mark"><Users aria-hidden="true" size={20}/></div><strong>No linked accounts</strong></div>}
		</div>
		{isOpen && <Modal title={review ? 'Review account link' : 'Link publisher account'} description={publisher.name} className="publisher-editor-modal"
			closeLabel="Close account editor" busy={isSaving} onClose={() => review ? setReview(false) : setOpen(false)}
			discard={!review && email ? { message: 'Discard your account link?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			{(requestClose) => review ? <div className="publisher-account-review">
				<p><strong>{email.trim()}</strong> will receive publisher portal access for <strong>{publisher.name}</strong>.</p>
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				<div className="scholark-modal-actions">
					<Button ref={backToEditRef} disabled={isSaving} onClick={() => setReview(false)} size="sm" type="button" variant="outline">Back to edit</Button>
					<Button disabled={isSaving} onClick={() => void save()} size="sm" type="button">{isSaving ? 'Linking…' : 'Link account'}</Button>
				</div>
			</div> : <form className="institution-form" onSubmit={(event) => { event.preventDefault(); setError(undefined); setReview(true); }}>
				<div className="institution-form-fields">
					<label className="institution-form-description"><FormFieldLabel>Account email</FormFieldLabel><input ref={emailRef} aria-describedby="publisher-account-help" autoComplete="email" required type="email"
						value={email} onChange={(event) => setEmail(event.target.value)}/></label>
				</div>
				<p id="publisher-account-help" className="publisher-field-help">Use an existing ScholArk account with a confirmed email address.</p>
				<div className="institution-form-actions">
					<Button onClick={() => requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button size="sm" type="submit">Review account link</Button>
				</div>
			</form>}
		</Modal>}
	</section>;
}

function PublisherForm({
	onCancel,
	onSubmit,
	publisher,
}: {
	onCancel: () => void;
	onSubmit: (input: CreatePublisherInput) => Promise<void>;
	publisher?: PublisherProfile;
}) {
	const [name, setName] = useState(publisher?.name ?? '');
	const [slug, setSlug] = useState(publisher?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(publisher));
	const [websiteUrl, setWebsiteUrl] = useState(publisher?.websiteUrl ?? '');
	const dirty = name !== (publisher?.name ?? '') || slug !== (publisher?.slug ?? '') || websiteUrl !== (publisher?.websiteUrl ?? '');
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({ name: name.trim(), slug: slug.trim(), websiteUrl: websiteUrl.trim() });
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Publisher could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return <Modal title={publisher ? 'Edit publisher' : 'Add publisher'} description={publisher?.name} className="publisher-editor-modal"
		closeLabel="Close publisher editor" busy={isSaving} onClose={onCancel}
		discard={dirty ? { message: 'Discard your unsaved publisher changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
		<form className="institution-form" onSubmit={handleSubmit}>
			<fieldset className="institution-form-fields" disabled={isSaving}>
				<label><FormFieldLabel>Name</FormFieldLabel><input autoComplete="off" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setName(value);
					if (!slugEdited) {
						setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
					}
				}} required value={name}/></label>
				<label><FormFieldLabel>Slug</FormFieldLabel><input aria-label="Publisher slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				<label className="institution-form-description">Website URL<input autoComplete="url" maxLength={2048} onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://example.com" type="url" value={websiteUrl}/></label>
			</fieldset>
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
				<Button disabled={isSaving} size="sm" type="submit"><Check aria-hidden="true" size={14}/>{isSaving ? 'Saving…' : publisher ? 'Save changes' : 'Create publisher'}</Button>
			</div>
		</form>
	</Modal>;
}