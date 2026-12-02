import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	Check,
	ChevronLeft,
	ChevronRight,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	Tags,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';
import { Link } from 'react-router-dom';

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
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const pageSize = 10;

export function TaxonomyListPage() {
	const { params, update, offset } = useAdminFilters();
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const type = params.get('type') ?? '';
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [editingTerm, setEditingTerm] = useState<TaxonomyTerm>();
	const [result, setResult] = useState<TaxonomyTermListResponse>();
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
		getTaxonomyTermList(debouncedSearch, offset, type, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Taxonomy terms could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [offset, reloadKey, isSearchPending, type, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Catalog</p>
					<h1 id="page-title">Taxonomy</h1>
					<p className="page-description">Browse the terms used to organize games and learning spaces.</p>
				</div>
				<div className="institution-heading-actions">
					<Button className="refresh-button" onClick={() => {
						setEditingTerm(undefined);
						setCreateOpen(!isCreateOpen);
					}} size="sm" type="button" variant={isCreateOpen ? 'outline' : 'default'}>
						{isCreateOpen ? <X size={15}/> : <Plus size={15}/>} {isCreateOpen ? 'Cancel' : 'Add term'}
					</Button>
					<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline">
						<RefreshCw size={15}/> Refresh
					</Button>
				</div>
			</div>
			{(isCreateOpen || editingTerm) && (
				<TaxonomyTermForm
					key={editingTerm?.id ?? 'new'}
					onCancel={() => {
						setCreateOpen(false);
						setEditingTerm(undefined);
					}}
					onSubmit={async (input) => {
						if (editingTerm) {
							await updateTaxonomyTerm(editingTerm.id, input);
						} else {
							await createTaxonomyTerm(input);
						}
						setCreateOpen(false);
						setEditingTerm(undefined);
						setReloadKey((current) => current + 1);
					}}
					submitLabel={editingTerm ? 'Save changes' : 'Create term'}
					term={editingTerm}
				/>
			)}
			<div aria-label="Taxonomy types" className="billing-tabs" role="group">
				{[['', 'All terms'], ['category', 'Categories'], ['genre', 'Genres'], ['skill', 'Skills'], ['subject', 'Subjects'], ['theme', 'Themes']].map(([value, label]) => <button
					aria-pressed={type === value}
					key={value}
					onClick={() => update({ type: value, offset: '' })}
					type="button">{label}</button>)}
			</div>
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search taxonomy terms" onChange={(event) => {
						update({ q: event.target.value, offset: '' }, true);
					}} placeholder="Search labels or slugs" value={search}/>
				</label>
			</div>
			<div className="table-frame">
				<div className="institution-table-header taxonomy-table-header"><span>Term</span><span>Type</span><span>Slug</span><span/></div>
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey(reloadKey + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading taxonomy terms" className="table-loading" role="status"><span/><span/><span/></div>}
				{!isLoading && !error && result?.taxonomyTermList.length === 0 && <div className="empty-state"><div className="empty-mark"><Tags size={20}/></div><strong>No taxonomy terms found</strong><p>Try a different label, slug, or type.</p></div>}
				{!isLoading && !error && result && result.taxonomyTermList.length > 0 && <div className="institution-rows">{result.taxonomyTermList.map((term) => <TaxonomyTermRow key={term.id} onEdit={() => {
					setCreateOpen(false);
					setEditingTerm(term);
				}} term={term}/>)}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No terms' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function TaxonomyTermRow({ onEdit, term }: { onEdit: () => void; term: TaxonomyTerm }) {
	return (
		<div className="institution-row taxonomy-row">
			<div className="institution-name-cell">
				<div className="institution-row-mark"><Tags size={16}/></div>
				<div><strong>{term.label}</strong><span>{term.id}</span></div>
			</div>
			<span className="taxonomy-type-badge">{term.type}</span>
			<span className="institution-slug">{term.slug}</span>
			<Button aria-label={`Edit ${term.label}`} className="row-open" onClick={onEdit} size="icon" type="button" variant="ghost"><Pencil size={14}/></Button>
		</div>
	);
}

function TaxonomyTermForm({
	onCancel,
	onSubmit,
	submitLabel,
	term,
}: {
	onCancel: () => void;
	onSubmit: (input: CreateTaxonomyTermInput) => Promise<void>;
	submitLabel: string;
	term?: TaxonomyTerm;
}) {
	const [label, setLabel] = useState(term?.label ?? '');
	const [slug, setSlug] = useState(term?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(term));
	const [type, setType] = useState<TaxonomyTermType>(term?.type ?? 'category');
	const [error, setError] = useState<string>();
	const { fromHere } = useAdminNavigation();
	const [usage, setUsage] = useState<AdminTaxonomyUsage>();
	const [usageError, setUsageError] = useState('');
	const [usageAttempt, setUsageAttempt] = useState(0);

	useEffect(() => {
		if (!term) return;
		const controller = new AbortController();
		setUsageError('');
		getAdminTaxonomyUsage(term.id, controller.signal).then((value) => {
			if (!controller.signal.aborted) setUsage(value);
		}).catch((requestError: Error) => {
			if (!controller.signal.aborted) setUsageError(requestError.message);
		});
		return () => controller.abort();
	}, [term, usageAttempt]);

	const [isSaving, setSaving] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({ label: label.trim(), slug: slug.trim(), type });
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Taxonomy term could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<form className="institution-form" onSubmit={handleSubmit}>
			<div className="institution-form-fields">
				<label>Label<input autoComplete="off" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setLabel(value);
					if (!slugEdited) {
						setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
					}
				}} required value={label}/></label>
				<label>Slug<input aria-label="Taxonomy term slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				<label>Type<select onChange={(event) => setType(event.target.value as TaxonomyTermType)} value={type}>
					<option value="category">Category</option>
					<option value="genre">Genre</option>
					<option value="skill">Skill</option>
					<option value="subject">Subject</option>
					<option value="theme">Theme</option>
				</select></label>
			</div>
			{term && <section aria-labelledby="taxonomy-usage-title" className="detail-section">
				<h3 id="taxonomy-usage-title">Where “{term.label}” is used</h3>
				{!usage && !usageError && <p role="status">Loading term usage…</p>}
				{usageError && <div role="alert">{usageError} <Button onClick={() => setUsageAttempt((value) => value + 1)} size="sm" type="button" variant="outline">Retry</Button></div>}
				{usage && <>
					{[
						{ count: usage.gameCount, items: usage.games, name: 'Games', path: '/games' },
						{ count: usage.sectionCount, items: usage.sections, name: 'Sections', path: '/sections' },
					].map(({ count, items, name, path }) => <div key={path}>
						<h4>{name} ({count})</h4>
						{items.length > 0 && <ul className="related-record-list">{items.map((item) => <li key={item.id}><Link state={fromHere} to={`${path}/${item.id}`}>{item.name}</Link></li>)}</ul>}
						{count > items.length && <p>Showing the first {items.length} of {count} records.</p>}
					</div>)}
				</>}
			</section>}

			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={isSaving || Boolean(term && !usage)} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : submitLabel}</Button>
			</div>
		</form>
	);
}