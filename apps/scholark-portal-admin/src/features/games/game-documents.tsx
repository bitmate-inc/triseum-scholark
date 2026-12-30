import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	ExternalLink,
	FileText,
	Link2,
	Pencil,
	Plus,
	Search,
	ShieldCheck,
	Video,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';
import { Link } from 'react-router-dom';

import { AdminListStatus } from '../../components/admin-list-status';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import { adminDocumentRequest, type AdminGameProfile } from '../../lib/admin-api';
import { useAdminNavigation } from '../../lib/admin-navigation';

type Resource = {
	id?: string;
	gameVersionId?: string;
	title: string;
	description?: string;
	group: string;
	type: 'document' | 'video' | 'link';
	audience: 'public' | 'license_holder' | 'instructor';
	url: string;
	sortOrder: number;
	publishedAt?: string;
};

type Agreement = { id?: string; title: string; version: string; documentUrl: string; publishedAt?: string };
const emptyResource: Resource = { title: '', group: 'Resources', url: '', type: 'document', audience: 'license_holder', sortOrder: 0 };
const emptyAgreement: Agreement = { title: 'End User License Agreement', version: '', documentUrl: '' };

function errorMessage(error: unknown) {
	return error instanceof Error ? error.message : 'The document request failed.';
}

const resourceAudienceLabels: Record<Resource['audience'], string> = {
	license_holder: 'License holders',
	instructor: 'Assigned instructors',
	public: 'Public',
};

const resourceTypeLabels: Record<Resource['type'], string> = { document: 'Document', video: 'Video', link: 'Link' };
const resourceTypeIcons = { document: FileText, video: Video, link: Link2 };

function resourceAssignmentKey(resource: Resource) {
	return JSON.stringify([resource.url.trim(), resource.audience, resource.group.trim()]);
}

function groupResources(resources: Resource[]) {
	const byUrl = new Map<string, Resource[]>();
	for (const resource of resources) {
		const url = resource.url.trim();
		const existing = byUrl.get(url);
		if (existing) existing.push(resource);
		else byUrl.set(url, [resource]);
	}
	return [...byUrl.values()];
}

function availableResourceLinks(resources: Resource[], versionId: string | undefined, keyword: string) {
	const assignedKeys = new Set(resources.filter((resource) => !resource.gameVersionId || resource.gameVersionId === versionId)
		.map(resourceAssignmentKey));

	return groupResources(resources.filter((source) => !assignedKeys.has(resourceAssignmentKey(source)))).flatMap((items) => {
		const match = items.find((item) => [item.title, item.group, item.url, resourceAudienceLabels[item.audience]]
			.some((value) => value.toLowerCase().includes(keyword)));
		return match ? [match] : [];
	});
}

function VersionResourceTable({ resources, busy, onEdit }: {
	resources: Resource[];
	busy: boolean;
	onEdit: (resource: Resource) => void;
}) {
	return <EducationTable label="Version resources" records={resources} getId={(resource) => resource.id!} columns={[
		{
			label: 'Resource', cell: (resource) => <a className="game-document-link" href={resource.url} rel="noreferrer" target="_blank">
				{resource.title} <ExternalLink aria-hidden="true" size={13}/>
			</a>
		},
		{ label: 'Type', cell: (resource) => resourceTypeLabels[resource.type] },
		{ label: 'Group', cell: (resource) => resource.group },
		{ label: 'Audience', cell: (resource) => resourceAudienceLabels[resource.audience] },
		{
			label: 'Status', cell: (resource) => <span className={`publication-state state-${resource.publishedAt ? 'published' : 'unpublished'}`}>
				{resource.publishedAt ? 'Published' : 'Draft'}
			</span>
		},
		{
			label: 'Actions', cell: (resource) => <button aria-label={`Edit ${resource.title}, ${resourceAudienceLabels[resource.audience]}`} disabled={busy}
				onClick={() => onEdit(resource)} type="button">Edit</button>
		},
	]}/>;
}

export function GameResources({ game, initialVersion = '', versionId }: {
	game: AdminGameProfile;
	initialVersion?: string;
	versionId?: string;
}) {
	const path = `games/${game.id}/resources`;
	const [list, setList] = useState<Resource[]>();
	const [editor, setEditor] = useState<'pick' | 'attach' | 'write'>();
	const [draft, setDraft] = useState<Resource>();
	const [dirty, setDirty] = useState(false);
	const [pickerSearch, setPickerSearch] = useState('');
	const [published, setPublished] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const [loadError, setLoadError] = useState<string>();
	const [reload, setReload] = useState(0);
	const [search, setSearch] = useState('');
	const [version, setVersion] = useState(initialVersion);
	const [audience, setAudience] = useState('');
	const [publication, setPublication] = useState('');
	const versionLabels = new Map(game.versionList.map(({ id, publisherVersion }) => [id, publisherVersion]));
	const versionLabel = (record: Resource) => record.gameVersionId
		? 'Version ' + (versionLabels.get(record.gameVersionId) ?? 'unavailable')
		: 'All versions';
	const scope = versionId ?? version;
	const versionContext = versionId ? `${game.title} · Version ${versionLabels.get(versionId)}` : game.title;

	useEffect(() => {
		const controller = new AbortController();
		setLoadError(undefined);
		void adminDocumentRequest<Resource[]>(path, 'GET', undefined, controller.signal).then((value) => {
			if (!controller.signal.aborted) setList(value);
		}).catch((cause) => {
			if (!controller.signal.aborted) setLoadError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path, reload]);

	function openWriter(resource: Resource, mode: 'attach' | 'write' = 'write') {
		setDraft(resource);
		setDirty(false);
		setPublished(Boolean(resource.publishedAt));
		setError(undefined);
		setEditor(mode);
	}

	function openPicker() {
		setPickerSearch('');
		setError(undefined);
		setDraft(undefined);
		setDirty(false);
		setEditor('pick');
	}

	function closeEditor() {
		setEditor(undefined);
		setDraft(undefined);
	}

	async function save(event: FormEvent) {
		event.preventDefault();
		if (!draft || busy) return;
		setError(undefined);
		const { id, title, group, url, type, audience, sortOrder, description, gameVersionId } = draft;
		const sameAssignment = list?.some((item) => item.id !== id && item.url.trim() === url.trim()
			&& (item.gameVersionId ?? '') === (gameVersionId ?? '') && item.audience === audience && item.group === group.trim());
		if (sameAssignment) {
			setError('This link is already assigned to that version, audience, and group. Edit the existing assignment instead.');
			return;
		}
		setBusy(true);
		try {
			const resource = await adminDocumentRequest<Resource>(id ? `${path}/${id}` : path, id ? 'PUT' : 'POST',
				{ title, group, url: url.trim(), type, audience, sortOrder, description, gameVersionId: gameVersionId || null, published });
			setList((current) => [...(current ?? []).filter(({ id }) => id !== resource.id), resource]
				.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title)));
			if (versionId && !id) {
				setSearch('');
				setAudience('');
				setPublication('');
			}
			closeEditor();
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	const query = search.trim().toLowerCase();
	const matchesSearch = (resource: Resource) =>
		[resource.title, resource.group, resource.url, resource.description, versionLabel(resource), resourceAudienceLabels[resource.audience]]
			.some((value) => value?.toLowerCase().includes(query));
	const scopedList = (list ?? []).filter((resource) => versionId
		? resource.gameVersionId === versionId
		: !scope || !resource.gameVersionId || resource.gameVersionId === scope);
	const filteredList = scopedList.filter((resource) =>
		(!audience || audience === resource.audience) &&
		(!publication || Boolean(resource.publishedAt) === (publication === 'published')));
	const versionResources = versionId ? filteredList.filter(matchesSearch) : [];
	const groups = versionId ? [] : groupResources(filteredList).filter((items) => items.some(matchesSearch));
	const assignmentCount = groups.reduce((count, items) => count + items.length, 0);
	const rowCount = versionId ? versionResources.length : groups.length;
	const hasFilters = Boolean(search || version || audience || publication);
	const keyword = pickerSearch.trim().toLowerCase();
	const eligibleLinks = editor === 'pick' ? availableResourceLinks(list ?? [], versionId, keyword) : [];
	const headingId = versionId ? 'version-resources-heading' : 'game-resource-heading';
	const Heading = versionId ? 'h3' : 'h2';

	return <section aria-labelledby={headingId} id={versionId ? 'version-resources' : undefined} tabIndex={versionId ? -1 : undefined}
		className={versionId ? 'game-documents game-version-resources' : 'game-documents'}>
		<div className="education-list-heading game-resource-section-heading">
			<Heading id={headingId}>Resources{versionId && list ? ` (${scopedList.length})` : ''}</Heading>
			<Button disabled={!list || busy} onClick={() => {
				if (versionId) openPicker();
				else openWriter({ ...emptyResource, gameVersionId: version && version !== 'game-wide' ? version : undefined });
			}} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add resource</Button>
		</div>
		{(!versionId || scopedList.length > 6 || hasFilters) && <div className="table-toolbar education-table-toolbar game-document-filters">
			<label className="search-field"><Search aria-hidden="true" size={16}/>
				<input aria-label="Search resources" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search resources, groups, or URLs"/>
			</label>
			{!versionId && <label className="status-filter">Version<select aria-label="Filter resources by version" value={version} onChange={(event) => setVersion(event.target.value)}>
				<option value="">All versions</option><option value="game-wide">Game-wide only</option>
				{game.versionList.map(({ id, publisherVersion }) => <option key={id} value={id}>{publisherVersion}</option>)}
			</select></label>}
			<label className="status-filter">Audience<select aria-label="Filter resources by audience" value={audience} onChange={(event) => setAudience(event.target.value)}>
				<option value="">All audiences</option>
				{Object.entries(resourceAudienceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
			</select></label>
			<label className="status-filter">Status<select aria-label="Filter resources by status" value={publication} onChange={(event) => setPublication(event.target.value)}>
				<option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option>
			</select></label>
			{hasFilters && <Button onClick={() => { setSearch(''); setVersion(''); setAudience(''); setPublication(''); }} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>}
		{rowCount > 0 && <p className="game-document-count" role="status">
			{versionId ? `${rowCount} ${rowCount === 1 ? 'resource' : 'resources'}` : `${rowCount} ${rowCount === 1 ? 'link' : 'links'} · ${assignmentCount} ${assignmentCount === 1 ? 'assignment' : 'assignments'}`}
		</p>}
		<div className="table-frame game-document-frame">
			<AdminListStatus loading={!list && !loadError} rowCount={rowCount} label="resources" error={loadError} onRetry={() => setReload((count) => count + 1)}/>
			{list && rowCount === 0 && <div className="empty-state"><FileText aria-hidden="true" size={20}/><strong>{hasFilters ? 'No matching resources' : 'No resources yet'}</strong></div>}
			{versionResources.length > 0 && <VersionResourceTable resources={versionResources} busy={busy} onEdit={openWriter}/>}
			{groups.length > 0 && <ul aria-label="Game resource links" className="game-document-list">{groups.map((items) => {
				const resource = items[0]!;
				const Icon = resourceTypeIcons[resource.type];
				const assignment = (item: Resource) => <li className="game-resource-assignment" key={item.id}>
					<div><strong>{versionLabel(item)}</strong><small>{item.title === resource.title ? item.group : `${item.title} · ${item.group}`}</small></div>
					<span>{resourceAudienceLabels[item.audience]}</span>
					<span className={`publication-state state-${item.publishedAt ? 'published' : 'unpublished'}`}>{item.publishedAt ? 'Published' : 'Draft'}</span>
					<Button disabled={busy} onClick={() => openWriter(item)} size="sm" type="button" variant="outline"
						aria-label={`Edit ${item.title}, ${versionLabel(item)}, ${resourceAudienceLabels[item.audience]}`}>Edit</Button>
				</li>;
				return <li className="game-document-item" key={resource.url.trim()}>
					<div className="game-document-identity">
						<span className="institution-row-mark"><Icon aria-hidden="true" size={17}/></span>
						<div><strong>{resource.title}</strong><small>{resourceTypeLabels[resource.type]} · {URL.canParse(resource.url) ? new URL(resource.url).hostname : resource.url}</small></div>
						<a className="game-document-link" href={resource.url} rel="noreferrer" target="_blank" aria-label={`Open ${resource.title}`}>Open link <ExternalLink aria-hidden="true" size={14}/></a>
					</div>
					{items.length === 1 ? <ul className="game-resource-assignments">{assignment(resource)}</ul>
						: <details className="game-resource-scopes"><summary>{items.length} assignments</summary>
							<ul className="game-resource-assignments">{items.map(assignment)}</ul>
						</details>}
				</li>;
			})}</ul>}
		</div>
		{editor && <Modal title={editor === 'pick' ? 'Add resource' : editor === 'attach' ? 'Add existing resource' : draft?.id ? 'Edit resource assignment' : versionId ? 'Create resource' : 'Add resource'}
			description={versionContext} className="section-listing-modal" closeLabel="Close resource editor" busy={busy} onClose={closeEditor}
			discard={dirty ? { message: 'Discard your unsaved resource changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			{(requestClose) => <>
				{editor === 'pick' && <div className="game-resource-picker">
					<div className="game-resource-picker-heading">
						<h3>Choose an existing resource</h3>
						<Button onClick={() => openWriter({ ...emptyResource, gameVersionId: versionId })} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Create new resource</Button>
					</div>
					<label className="search-field"><Search aria-hidden="true" size={16}/>
						<input aria-label="Search existing resources" type="search" value={pickerSearch} onChange={(event) => setPickerSearch(event.target.value)} placeholder="Search resources, groups, or URLs"/>
					</label>
					{eligibleLinks.length === 0 ? <p className="game-panel-empty">{pickerSearch.trim() ? 'No matching resources.' : 'No other resources are available for this version.'}</p>
						: <ul className="game-resource-picker-list" aria-label="Existing resources">
							{eligibleLinks.map((resource) => <li key={resource.url.trim()}>
								<button type="button" onClick={() => openWriter({ ...resource, id: undefined, gameVersionId: versionId, publishedAt: undefined }, 'attach')}>
									<span><strong>{resource.title}</strong><small>{resource.group} · {resourceAudienceLabels[resource.audience]} · {versionLabel(resource)}</small></span>
									<span className="game-resource-picker-action">Select</span>
								</button>
							</li>)}
						</ul>}
				</div>}
				{editor !== 'pick' && draft && <form className="institution-form game-document-form" onChange={() => setDirty(true)} onSubmit={(event) => void save(event)}>
					{versionId && !draft.id && <Button disabled={busy} size="sm" type="button" variant="ghost" onClick={() => requestClose(openPicker)}>Back to resources</Button>}
					<fieldset disabled={busy} className="institution-form-fields">
						<label><FormFieldLabel>Title</FormFieldLabel><input maxLength={200} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label>
						<label><FormFieldLabel>Group</FormFieldLabel><input maxLength={160} required value={draft.group} onChange={(event) => setDraft({ ...draft, group: event.target.value })}/></label>
						<label className="institution-form-description"><FormFieldLabel required={editor !== 'attach'}>URL</FormFieldLabel><input maxLength={2048} required={editor !== 'attach'} readOnly={editor === 'attach'} type="url" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })}/></label>
						{!versionId && <label>Version<select aria-label="Version" value={draft.gameVersionId ?? ''} onChange={(event) => setDraft({ ...draft, gameVersionId: event.target.value })}>
							<option value="">All versions</option>{game.versionList.map((item) => <option key={item.id} value={item.id}>{item.publisherVersion}</option>)}
						</select></label>}
						<label>Audience<select aria-label="Audience" value={draft.audience} onChange={(event) => setDraft({ ...draft, audience: event.target.value as Resource['audience'] })}>
							{Object.entries(resourceAudienceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
						</select></label>
						<label>Type<select aria-label="Type" value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as Resource['type'] })}>
							{Object.entries(resourceTypeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
						</select></label>
						<label><FormFieldLabel>Display order</FormFieldLabel><input min={0} required type="number" value={draft.sortOrder} onChange={(event) => setDraft({ ...draft, sortOrder: Number(event.target.value) })}/></label>
						<label className="institution-form-description">Description<textarea maxLength={4000} value={draft.description ?? ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })}/></label>
						<label className="game-document-check"><input checked={published} onChange={(event) => setPublished(event.target.checked)} type="checkbox"/>Published</label>
					</fieldset>
					<footer className="admin-editor-footer">
						{error && <p className="institution-form-error" role="alert">{error}</p>}
						<div className="institution-form-actions">
							<Button disabled={busy} size="sm" type="button" variant="outline" onClick={() => requestClose()}>Cancel</Button>
							<Button disabled={busy} size="sm" type="submit">{busy ? 'Saving…' : editor === 'attach' ? 'Add to version' : 'Save resource'}</Button>
						</div>
					</footer>
				</form>}
			</>}
		</Modal>}
	</section>;
}

export function PublisherAgreements({ publisherId, publisherName }: { publisherId: string; publisherName: string }) {
	const path = `publishers/${publisherId}/agreements`;
	const [list, setList] = useState<Agreement[]>();
	const [draft, setDraft] = useState<Agreement>();
	const [dirty, setDirty] = useState(false);
	const [published, setPublished] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();
	const [loadError, setLoadError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setLoadError(undefined);
		void adminDocumentRequest<Agreement[]>(path, 'GET', undefined, controller.signal).then((value) => {
			if (!controller.signal.aborted) setList(value);
		}).catch((cause) => {
			if (!controller.signal.aborted) setLoadError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path, reload]);

	function edit(agreement: Agreement) {
		setError(undefined);
		setPublished(false);
		setDirty(false);
		setDraft(agreement);
	}

	async function save(event: FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setBusy(true);
		setError(undefined);
		try {
			const { title, version, documentUrl, id } = draft;
			const agreement = await adminDocumentRequest<Agreement>(id ? `${path}/${id}` : path, id ? 'PUT' : 'POST',
				{ title, version, documentUrl, published });
			setList((current) => [...(current ?? []).filter(({ id }) => id !== agreement.id), agreement]);
			setDraft(undefined);
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	return <section aria-labelledby="publisher-agreements-heading" className="game-documents">
		<div className="education-list-heading">
			<h2 id="publisher-agreements-heading">End user license agreements</h2>
			<Button disabled={busy || !list} onClick={() => edit(emptyAgreement)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add revision</Button>
		</div>
		<div className="table-frame game-document-frame">
			<AdminListStatus loading={!list && !loadError} rowCount={list?.length} label="agreements" error={loadError} onRetry={() => setReload((count) => count + 1)}/>
			{list?.length === 0 && <div className="empty-state"><ShieldCheck aria-hidden="true" size={20}/><strong>No agreements yet</strong></div>}
			{list && list.length > 0 && <EducationTable label="Agreement revisions" records={list} getId={(agreement) => agreement.id!} columns={[
				{
					label: 'Agreement', cell: (agreement) => <a className="game-document-link" href={agreement.documentUrl} rel="noreferrer" target="_blank">
						{agreement.title} <ExternalLink aria-hidden="true" size={14}/>
					</a>
				},
				{ label: 'Revision', cell: (agreement) => agreement.version },
				{
					label: 'Status', cell: (agreement) => <span className={`publication-state state-${agreement.publishedAt ? 'published' : 'unpublished'}`}>
						{agreement.publishedAt ? 'Published' : 'Draft'}
					</span>
				},
				{
					label: 'Actions', cell: (agreement) => !agreement.publishedAt && <button aria-label={`Edit draft ${agreement.version}`} disabled={busy}
						onClick={() => edit(agreement)} type="button"><Pencil aria-hidden="true" size={13}/> Edit draft</button>
				},
			]}/>}
		</div>
		{draft && <Modal title={draft.id ? 'Edit agreement revision' : 'Add agreement revision'} description={publisherName} closeLabel="Close agreement editor"
			className="publisher-editor-modal" busy={busy} onClose={() => setDraft(undefined)}
			discard={dirty ? { message: 'Discard your unsaved agreement changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			{(requestClose) => <form className="institution-form game-document-form" onChange={() => setDirty(true)} onSubmit={(event) => void save(event)}>
				<fieldset disabled={busy} className="institution-form-fields">
					<label><FormFieldLabel>Title</FormFieldLabel><input maxLength={200} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })}/></label>
					<label><FormFieldLabel>Revision</FormFieldLabel><input maxLength={120} required value={draft.version} onChange={(event) => setDraft({ ...draft, version: event.target.value })}/></label>
					<label className="institution-form-description"><FormFieldLabel>Permanent document URL</FormFieldLabel><input maxLength={2048} required type="url" value={draft.documentUrl} onChange={(event) => setDraft({ ...draft, documentUrl: event.target.value })}/></label>
					<label className="game-document-check"><input checked={published} onChange={(event) => setPublished(event.target.checked)} type="checkbox"/>Publish and lock this revision</label>
					{published && <p className="institution-form-description admin-lock-notice" role="status">
						{publisherName} · {draft.version || 'New revision'}<br/>{draft.documentUrl}<br/>Published revisions cannot be edited.
					</p>}
				</fieldset>
				{error && <p className="institution-form-error" role="alert">{error}</p>}
				<div className="institution-form-actions">
					<Button disabled={busy} size="sm" onClick={() => requestClose()} type="button" variant="outline">Cancel</Button>
					<Button disabled={busy} size="sm" type="submit">{busy ? 'Saving…' : published ? 'Publish and lock' : 'Save agreement'}</Button>
				</div>
			</form>}
		</Modal>}
	</section>;
}

export function GameVersionAgreement({ game, versionId }: { game: AdminGameProfile; versionId: string }) {
	const path = `games/${game.id}/versions/${versionId}/agreement`;
	const publisherPath = `publishers/${game.publisher.id}/agreements`;
	const { fromHere } = useAdminNavigation();
	const [list, setList] = useState<Agreement[]>();
	const [saved, setSaved] = useState('');
	const [selected, setSelected] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		void Promise.all([
			adminDocumentRequest<Agreement[]>(publisherPath, 'GET', undefined, controller.signal),
			adminDocumentRequest<{ revisionId: string | null }>(path, 'GET', undefined, controller.signal),
		]).then(([agreements, assignment]) => {
			if (controller.signal.aborted) return;
			setList(agreements.filter((agreement) => agreement.publishedAt));
			setSaved(assignment.revisionId ?? '');
			setSelected(assignment.revisionId ?? '');
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(errorMessage(cause));
		});
		return () => controller.abort();
	}, [path, publisherPath]);

	async function save(event: FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(undefined);
		try {
			const result = await adminDocumentRequest<{ revisionId: string | null }>(path, 'PUT', { revisionId: selected || null });
			setSaved(result.revisionId ?? '');
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setBusy(false);
		}
	}

	const assigned = list?.find((agreement) => agreement.id === saved);
	return <section aria-label="License agreement" className="game-agreement-panel" id="version-agreement" tabIndex={-1}>
		<div className="game-agreement-heading">
			<h3><ShieldCheck aria-hidden="true" size={17}/> License agreement</h3>
			<Link className="game-document-link" state={fromHere} to={`/publishers/${game.publisher.id}?tab=agreements`}>Manage publisher agreements</Link>
		</div>
		{!list && !error && <p className="game-agreement-note" role="status">Loading agreement…</p>}
		{assigned && <p className="game-agreement-note">
			Required: <a className="game-document-link" href={assigned.documentUrl} rel="noreferrer" target="_blank">{assigned.title} · {assigned.version} <ExternalLink aria-hidden="true" size={14}/></a>
		</p>}
		{list && !saved && <p className="game-agreement-note">{list.length ? 'No agreement is required for this version.' : 'No published agreement revisions are available.'}</p>}
		{(Boolean(list?.length) || saved) && <form className="game-agreement-form" onSubmit={(event) => void save(event)}>
			<label>Required revision<select aria-label="Required revision" disabled={!list || busy} value={selected} onChange={(event) => setSelected(event.target.value)}>
				<option value="">No agreement required</option>
				{list?.map((agreement) => <option key={agreement.id} value={agreement.id}>{agreement.title} · {agreement.version}</option>)}
			</select></label>
			<Button disabled={busy || selected === saved} size="sm" type="submit" variant="outline">{busy ? 'Saving…' : 'Save assignment'}</Button>
		</form>}
		{error && <p className="institution-form-error" role="alert">{error}</p>}
	</section>;
}
