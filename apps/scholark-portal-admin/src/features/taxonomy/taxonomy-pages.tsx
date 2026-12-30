import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	Check,
	ChevronRight,
	Gamepad2,
	GraduationCap,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Tags,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useRef,
	useState
} from 'react';
import { Link } from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { directorySorting } from '../../components/admin-sort-select';
import {
	adminTablePageSizes,
	AdminTablePagination,
	useAdminPageSize
} from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	type AdminTaxonomyUsage,
	createTaxonomyTerm,
	type CreateTaxonomyTermInput,
	getAdminTaxonomyUsage,
	getTaxonomyTermList,
	type TaxonomyTerm,
	type TaxonomyTermListResponse,
	type TaxonomyTermType,
	updateTaxonomyTerm,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { useEducationNavigation } from '../../lib/education-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const taxonomyTypes = [
	{ value: 'category', label: 'Category', plural: 'Categories' },
	{ value: 'genre', label: 'Genre', plural: 'Genres' },
	{ value: 'skill', label: 'Skill', plural: 'Skills' },
	{ value: 'subject', label: 'Subject', plural: 'Subjects' },
	{ value: 'theme', label: 'Theme', plural: 'Themes' },
] as const satisfies readonly { value: TaxonomyTermType; label: string; plural: string }[];

type TermEditor = { term?: TaxonomyTerm };

export function TaxonomyListPage() {
	const { params, update, offset } = useAdminFilters();
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const taxonomyType = taxonomyTypes.find(({ value }) => value === params.get('type'));
	const type = taxonomyType?.value ?? '';
	const limit = useAdminPageSize(params.get('limit'));
	const [reloadKey, setReloadKey] = useState(0);
	const [editor, setEditor] = useState<TermEditor>();
	const usageId = params.get('usage') ?? '';
	const [notice, setNotice] = useState('');
	const [result, setResult] = useState<AdminListPage<TaxonomyTermListResponse>>();
	const sorting = directorySorting(params, update, result?.sort, 'type-asc', 'name', 'type');
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		setLoading(true);
		setError(undefined);
		if (isSearchPending) return;

		const controller = new AbortController();
		void getTaxonomyTermList(debouncedSearch, offset, type, controller.signal, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Taxonomy terms could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [sorting.requested, offset, limit, reloadKey, isSearchPending, type, debouncedSearch]);

	const total = result?.totalItemCount ?? 0;
	return <section className="page-content taxonomy-admin-page" aria-labelledby="page-title">
		<AdminPageHeading title="Taxonomy" description="Manage terms used to organize games and sections.">
			<Button onClick={() => setEditor({})} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add term</Button>
			<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div aria-label="Taxonomy types" className="taxonomy-type-tabs" role="group">
			<button aria-pressed={!type} onClick={() => update({ type: '', offset: '' })} type="button">All terms</button>
			{taxonomyTypes.map(({ value, plural }) => <button aria-pressed={type === value} key={value}
				onClick={() => update({ type: value, offset: '' })} type="button">{plural}</button>)}
		</div>
		<div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search taxonomy terms" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search labels or slugs" type="search" value={search}/>
			</label>
			{sorting.select}
			{search && <Button onClick={() => update({ q: '', offset: '' }, true)} size="sm" type="button" variant="ghost">Clear search</Button>}
		</div>
		{notice && <p className="taxonomy-notice" role="status">{notice}</p>}
		<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
			requestedLimit={limit} total={total} onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame taxonomy-table-frame">
				<AdminListStatus loading={isLoading} rowCount={result?.taxonomyTermList.length} label="taxonomy terms" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!isLoading && !error && result?.taxonomyTermList.length === 0 && <div className="empty-state"><div className="empty-mark"><Tags aria-hidden="true" size={20}/></div>
					<strong>{search ? 'No matching terms' : taxonomyType ? `No ${taxonomyType.plural.toLowerCase()} yet` : 'No taxonomy terms yet'}</strong>
				</div>}
				{result && result.taxonomyTermList.length > 0 && <EducationTable {...sorting.table} label="Taxonomy terms" records={result.taxonomyTermList} getId={(term) => term.id} columns={[
					{
						label: 'Term', sort: ['name-asc', 'name-desc'],
						cell: (term) => <div className="taxonomy-term-identity"><span className="institution-row-mark"><Tags aria-hidden="true" size={16}/></span><strong>{term.label}</strong></div>,
					},
					{ label: 'Type', sort: ['type-asc', 'type-desc'], cell: (term) => <span className="taxonomy-type-badge">{term.type}</span> },
					{ label: 'Slug', cell: (term) => <code className="taxonomy-slug">{term.slug}</code> },
					{
						label: 'Actions',
						cell: (term) => <div className="game-workflow-actions">
							<button aria-label={`View usage for ${term.label}`} onClick={() => update({ usage: term.id, usageKind: '', usageOffset: '' })} type="button">View usage</button>
							<button aria-label={`Edit ${term.label}`} onClick={() => setEditor({ term })} type="button"><Pencil aria-hidden="true" size={14}/> Edit</button>
						</div>,
					},
				]}/>}
			</div>
		</AdminTablePagination>
		{usageId && <TaxonomyUsageDialog id={usageId} label={result?.taxonomyTermList.find((term) => term.id === usageId)?.label}
			onClose={() => update({ usage: '', usageKind: '', usageOffset: '' }, true)}/>}
		{editor && <TaxonomyTermForm term={editor.term} initialType={taxonomyType?.value} onCancel={() => setEditor(undefined)} onSubmit={async (input) => {
			const saved = editor.term ? await updateTaxonomyTerm(editor.term.id, input) : await createTaxonomyTerm(input);
			setNotice(editor.term ? `Saved “${saved.label}”.` : `Created “${saved.label}”.`);
			setEditor(undefined);
			setReloadKey((key) => key + 1);
		}}/>}
	</section>;
}

function TaxonomyTermForm({ term, initialType = 'category', onCancel, onSubmit }: {
	term?: TaxonomyTerm;
	initialType?: TaxonomyTermType;
	onCancel: () => void;
	onSubmit: (input: CreateTaxonomyTermInput) => Promise<void>;
}) {
	const [label, setLabel] = useState(term?.label ?? '');
	const [slug, setSlug] = useState(term?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(term));
	const [type, setType] = useState<TaxonomyTermType>(term?.type ?? initialType);
	const [error, setError] = useState<string>();
	const [usage, setUsage] = useState<AdminTaxonomyUsage>();
	const [usageError, setUsageError] = useState<string>();
	const [usageAttempt, setUsageAttempt] = useState(0);
	const [isSaving, setSaving] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const termId = term?.id;
	const dirty = label !== (term?.label ?? '') || slug !== (term?.slug ?? '') || type !== (term?.type ?? initialType);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	useEffect(() => {
		if (!termId) return;
		const controller = new AbortController();
		setUsageError(undefined);
		void getAdminTaxonomyUsage(termId, controller.signal).then((value) => {
			if (!controller.signal.aborted) setUsage(value);
		}).catch((cause) => {
			if (!controller.signal.aborted) setUsageError(cause instanceof Error ? cause.message : 'Term usage could not be loaded.');
		});
		return () => controller.abort();
	}, [termId, usageAttempt]);

	const canSave = !isSaving && (!term || Boolean(usage));
	const submitHelp = term && !usage ? usageError ? 'Retry loading term usage to save changes.' : 'Loading term usage…' : undefined;
	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!canSave) return;
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({ label: label.trim(), slug: slug.trim(), type });
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Taxonomy term could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return <Modal title={term ? 'Edit taxonomy term' : 'Add taxonomy term'} description={term?.label} className="taxonomy-editor-modal"
		closeLabel="Close term editor" busy={isSaving} onClose={onCancel}
		discard={dirty ? { message: 'Discard your unsaved taxonomy changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
		<form className="institution-form taxonomy-editor-form" onSubmit={(event) => void handleSubmit(event)}>
			<fieldset disabled={isSaving} className="institution-form-fields">
				<label><FormFieldLabel>Label</FormFieldLabel><input autoComplete="off" maxLength={160} ref={inputRef} onChange={(event) => {
					const value = event.target.value;
					setLabel(value);
					if (!slugEdited) setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
				}} required value={label}/></label>
				<label>Type<select aria-label="Term type" onChange={(event) => setType(event.target.value as TaxonomyTermType)} value={type}>
					{taxonomyTypes.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
				</select></label>
				<div className="institution-form-description taxonomy-slug-field">
					<label htmlFor="taxonomy-term-slug"><FormFieldLabel>Slug</FormFieldLabel></label>
					<input aria-describedby="taxonomy-slug-help" id="taxonomy-term-slug" maxLength={160} onChange={(event) => {
						setSlugEdited(true);
						setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
					}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/>
					<p id="taxonomy-slug-help">Use lowercase letters, numbers, and hyphens.</p>
				</div>
			</fieldset>
			{term && <section aria-labelledby="taxonomy-usage-title" className="taxonomy-usage">
				<h3 id="taxonomy-usage-title">Where this term is used</h3>
				{!usage && !usageError && <p className="taxonomy-loading-usage" role="status">Loading term usage…</p>}
				{usageError && <AdminListStatus loading={false} label="term usage" error={usageError} onRetry={() => setUsageAttempt((key) => key + 1)}/>}
				{usage && <TaxonomyUsage usage={usage}/>}
			</section>}
			<footer className="admin-editor-footer">
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				{submitHelp && <p className="admin-editor-help" id="taxonomy-submit-help" role="status">{submitHelp}</p>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button aria-describedby={submitHelp ? 'taxonomy-submit-help' : undefined} disabled={!canSave} size="sm" type="submit"><Check aria-hidden="true" size={14}/>{isSaving ? 'Saving…' : term ? 'Save changes' : 'Create term'}</Button>
				</div>
			</footer>
		</form>
	</Modal>;
}

function TaxonomyUsage({ usage }: { usage: AdminTaxonomyUsage }) {
	const { fromHere } = useAdminNavigation();
	const { fromHere: educationFromHere } = useEducationNavigation();
	const groups = [
		{ name: 'Games', path: '/games', count: usage.gameCount, items: usage.games, Icon: Gamepad2, navigationState: fromHere },
		{ name: 'Sections', path: '/sections', count: usage.sectionCount, items: usage.sections, Icon: GraduationCap, navigationState: educationFromHere },
	];

	return <div className="taxonomy-usage-grid">{groups.map(({ name, path, count, items, Icon, navigationState }) => <section key={path} aria-label={name}>
		<h4><Icon aria-hidden="true" size={16}/> {name} <span>{count.toLocaleString()}</span></h4>
		{items.length ? <ul>{items.map((item) => <li key={item.id}>
			<Link state={navigationState} to={`${path}/${item.id}`}>{item.name}<ChevronRight aria-hidden="true" size={14}/></Link>
		</li>)}</ul> : <p>No {name.toLowerCase()} use this term.</p>}
		{count > items.length && <p>Showing {items.length.toLocaleString()} of {count.toLocaleString()}</p>}
	</section>)}</div>;
}

function TaxonomyUsageDialog({ id, label, onClose }: { id: string; label?: string; onClose: () => void }) {
	const { params, update } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const { fromHere: educationFromHere } = useEducationNavigation();
	const kind = params.get('usageKind') === 'sections' ? 'sections' : 'games';
	const limit = adminTablePageSizes[0];
	const requestedOffset = Number(params.get('usageOffset'));
	const offset = Number.isSafeInteger(requestedOffset) && requestedOffset >= 0 ? requestedOffset : 0;
	const [page, setPage] = useState<(AdminTaxonomyUsage & { offset: number })>();
	const [revision, setRevision] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		void getAdminTaxonomyUsage(id, controller.signal, offset, limit)
			.then((result) => { if (!controller.signal.aborted) setPage({ ...result, offset }); })
			.catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); })
			.finally(() => { if (!controller.signal.aborted) setLoading(false); });
		return () => controller.abort();
	}, [id, limit, offset, revision]);

	const records = page?.[kind] ?? [];
	const count = (kind === 'games' ? page?.gameCount : page?.sectionCount) ?? 0;
	return <Modal title="Taxonomy usage" description={label} className="taxonomy-editor-modal" closeLabel="Close usage" onClose={onClose}>
		<div aria-label="Usage type" className="taxonomy-type-tabs" role="group">
			<button aria-pressed={kind === 'games'} onClick={() => update({ usageKind: '', usageOffset: '' })} type="button">Games {page && `(${page.gameCount})`}</button>
			<button aria-pressed={kind === 'sections'} onClick={() => update({ usageKind: 'sections', usageOffset: '' })} type="button">Sections {page && `(${page.sectionCount})`}</button>
		</div>
		<AdminListStatus loading={loading} rowCount={records.length} label={kind} error={error} onRetry={() => setRevision((value) => value + 1)}/>
		{!loading && !error && !records.length && <p>No {kind} use this term.</p>}
		{records.length > 0 && <EducationTable label={kind === 'games' ? 'Games using this term' : 'Sections using this term'}
			records={records} getId={(record) => record.id} columns={[{
				label: 'Name', cell: (record) =>
					<Link className="education-record-link" state={kind === 'games' ? fromHere : educationFromHere} to={`/${kind}/${record.id}`}>{record.name}</Link>
			}]}/>}
		{page && count > 0 && <AdminTablePagination offset={page.offset} limit={limit} total={count} loading={loading || Boolean(error)}
			onOffset={(value) => update({ usageOffset: value ? String(value) : '' })}/>}
	</Modal>;
}
