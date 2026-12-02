import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Gamepad2,
	GraduationCap,
	Pencil,
	Plus,
	Power,
	RefreshCw,
	Search,
	X,
} from 'lucide-react';
import {
	type ChangeEvent,
	type FormEvent,
	type KeyboardEvent,
	useEffect,
	useState
} from 'react';
import {
	Link,
	useParams,
	useSearchParams
} from 'react-router-dom';

import {
	type Course,
	createSection,
	type CreateSectionInput,
	getAllCourses,
	getAllInstitutions,
	getAllInstructors,
	getAllTaxonomyTerms,
	getSection,
	getSectionGameListingList,
	getSectionList,
	type Institution,
	type Instructor,
	type Section,
	type SectionGameListing,
	type SectionGameListingListResponse,
	type SectionListResponse,
	type TaxonomyTerm,
	updateSection,
} from '../../lib/admin-api';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const pageSize = 10;

type SectionTab = 'overview' | 'courses' | 'instructors' | 'section-games' | 'taxonomy';

const sectionTabList: { id: SectionTab; label: string }[] = [
	{ id: 'overview', label: 'Overview' },
	{ id: 'courses', label: 'Courses' },
	{ id: 'instructors', label: 'Instructors' },
	{ id: 'section-games', label: 'Section games' },
	{ id: 'taxonomy', label: 'Taxonomy' },
];

function sectionTabFrom(value: string | null): SectionTab {
	return sectionTabList.find((tab) => tab.id === value)?.id ?? 'overview';
}

function sectionGameListingState(listing: SectionGameListing): string {
	const now = Date.now();
	if (!listing.publishedAt || new Date(listing.publishedAt).getTime() > now) {
		return 'unpublished';
	}
	if (new Date(listing.endAt).getTime() < now) {
		return 'expired';
	}
	if (new Date(listing.startAt).getTime() > now) {
		return 'scheduled';
	}
	return 'active';
}

export function SectionListPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const institutionId = searchParams.get('institutionId') ?? '';
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [statusFilter, setStatusFilter] = useState('');
	const [offset, setOffset] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [result, setResult] = useState<SectionListResponse>();
	const selectedSectionId = searchParams.get('selectedId') ?? result?.sectionList[0]?.id ?? '';
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);
	const [selectedSection, setSelectedSection] = useState<Section>();
	const [selectedSectionError, setSelectedSectionError] = useState<string>();
	const [isSelectedSectionLoading, setSelectedSectionLoading] = useState(false);

	useEffect(() => {
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		setResult(undefined);
		getSectionList(debouncedSearch, offset, statusFilter, institutionId, controller.signal)
			.then((sectionListResult) => {
				if (controller.signal.aborted) return;
				setResult(sectionListResult);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Sections could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					setLoading(false);
				}
			});

		return () => controller.abort();
	}, [institutionId, offset, reloadKey, isSearchPending, statusFilter, debouncedSearch]);

	useEffect(() => {
		if (!selectedSectionId) {
			setSelectedSection(undefined);
			setSelectedSectionError(undefined);
			setSelectedSectionLoading(false);
			return;
		}

		const controller = new AbortController();
		setSelectedSection(undefined);
		setSelectedSectionError(undefined);
		setSelectedSectionLoading(true);
		getSection(selectedSectionId, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setSelectedSection(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setSelectedSectionError(requestError instanceof Error ? requestError.message : 'Section details could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					setSelectedSectionLoading(false);
				}
			});

		return () => controller.abort();
	}, [reloadKey, selectedSectionId]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	function clearSelectedSection(): void {
		setSearchParams((current) => {
			if (!current.has('selectedId')) {
				return current;
			}
			const next = new URLSearchParams(current);
			next.delete('selectedId');
			return next;
		});
	}

	function selectSection(sectionId: string): void {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			next.set('selectedId', sectionId);
			if (!next.has('tab')) {
				next.set('tab', 'overview');
			}
			return next;
		});
	}

	function sectionDetailHref(section: Section): string {
		const detailParams = new URLSearchParams();
		detailParams.set('tab', searchParams.get('tab') ?? 'overview');
		if (institutionId) {
			detailParams.set('institutionId', institutionId);
		}
		return `/sections/${section.id}?${detailParams}`;
	}

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Education</p>
					<h1 id="page-title">Sections</h1>
					<p className="page-description">Review section records, institutional links, and portal status.</p>
				</div>
				<div className="institution-heading-actions">
					<Button className="refresh-button" onClick={() => setCreateOpen(!isCreateOpen)} size="sm" type="button" variant={isCreateOpen ? 'outline' : 'default'}>
						{isCreateOpen ? <X size={15}/> : <Plus size={15}/>} {isCreateOpen ? 'Cancel' : 'Add section'}
					</Button>
					<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline">
						<RefreshCw size={15}/> Refresh
					</Button>
				</div>
			</div>
			{isCreateOpen && (
				<SectionForm
					initialInstitutionId={institutionId || undefined}
					onCancel={() => setCreateOpen(false)}
					onSubmit={async (input) => {
						const section = await createSection(input);
						setCreateOpen(false);
						setSearch('');
						setStatusFilter('');
						setOffset(0);
						setReloadKey((current) => current + 1);
						setSearchParams((current) => {
							const next = new URLSearchParams(current);
							next.set('selectedId', section.id);
							next.set('tab', 'overview');
							return next;
						});
					}}
					submitLabel="Create section"
				/>
			)}
			{institutionId && <p className="filter-context">Filtered by institution <Link to={`/institutions/${institutionId}`}>view institution <ExternalLink size={13}/></Link></p>}
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search sections" onChange={(event) => {
						clearSelectedSection();
						setSearch(event.target.value);
						setOffset(0);
					}} placeholder="Search sections" value={search}/>
				</label>
				<label className="status-filter">
					<span>Status</span>
					<select aria-label="Filter by status" onChange={(event) => {
						clearSelectedSection();
						setStatusFilter(event.target.value);
						setOffset(0);
					}} value={statusFilter}>
						<option value="">All statuses</option>
						<option value="active">Active</option>
						<option value="inactive">Inactive</option>
					</select>
				</label>
			</div>
			<div className="table-frame">
				<div className="institution-table-header section-table-header">
					<span>Section</span><span>Institution</span><span>Status</span><span/>
				</div>
				{error && (
					<div className="inline-error" role="alert">
						<AlertCircle size={17}/><span>{error}</span>
						<Button onClick={() => setReloadKey(reloadKey + 1)} size="sm" variant="outline">Try again</Button>
					</div>
				)}
				{isLoading && <div aria-label="Loading sections" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.sectionList.length === 0 && (
					<div className="empty-state">
						<div className="empty-mark"><GraduationCap size={20}/></div>
						<strong>No sections found</strong>
						<p>Try a different search or status filter.</p>
					</div>
				)}
				{!isLoading && !error && result && result.sectionList.length > 0 && (
					<div className="institution-rows">
						{result.sectionList.map((section) => <SectionRow
							section={section}
							detailHref={sectionDetailHref(section)}
							isSelected={selectedSectionId === section.id}
							key={section.id}
							onSelect={() => selectSection(section.id)}
						/>)}
					</div>
				)}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No sections' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => {
						clearSelectedSection();
						setOffset(Math.max(0, offset - pageSize));
					}} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => {
						clearSelectedSection();
						setOffset(offset + pageSize);
					}} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
			{selectedSectionId && <section aria-label="Selected section" className="institution-selected-detail">
				{isSelectedSectionLoading && <div className="detail-loading" role="status">Loading section details...</div>}
				{selectedSectionError && <div className="detail-error" role="alert"><AlertCircle size={18}/>{selectedSectionError}</div>}
				{selectedSection && <SectionDetails
					section={selectedSection}
					key={selectedSection.id}
					onSectionUpdate={(updatedSection) => {
						setSelectedSection(updatedSection);
						setResult((current) => current ? {
							...current,
							sectionList: current.sectionList.map((item) => item.id === updatedSection.id ? updatedSection : item),
						} : current);
					}}
					embedded
				/>}
			</section>}
		</section>
	);
}

function SectionRow({
	section,
	detailHref,
	isSelected,
	onSelect,
}: {
	section: Section;
	detailHref: string;
	isSelected: boolean;
	onSelect: () => void;
}) {
	return (
		<div className={`institution-row section-row institution-master-row${isSelected ? ' is-selected' : ''}`}>
			<div className="institution-name-cell">
				<div className="institution-row-mark"><GraduationCap size={17}/></div>
				<div><button aria-pressed={isSelected} className="institution-select-button" onClick={onSelect} type="button">{section.name}</button><span>{section.code} · {section.slug} · {section.language}</span></div>
			</div>
			<Link className="section-institution-link" to={`/institutions/${section.institution.id}`}>{section.institution.name}</Link>
			<span className={`status-badge status-${section.status}`}>{section.status}</span>
			<Link aria-label={`Open ${section.name}`} className="row-open" to={detailHref}><ExternalLink size={15}/></Link>
		</div>
	);
}

export function SectionDetailPage() {
	const { id = '' } = useParams();
	const [searchParams] = useSearchParams();
	const [section, setSection] = useState<Section>();
	const [error, setError] = useState<string>();
	const returnParams = new URLSearchParams();
	returnParams.set('selectedId', id);
	returnParams.set('tab', searchParams.get('tab') ?? 'overview');
	if (searchParams.has('institutionId')) {
		returnParams.set('institutionId', searchParams.get('institutionId')!);
	}

	useEffect(() => {
		const controller = new AbortController();
		setSection(undefined);
		setError(undefined);
		getSection(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setSection(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Section details could not be loaded.');
			});

		return () => controller.abort();
	}, [id]);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" to={`/sections?${returnParams}`}><ArrowLeft size={15}/> Sections</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !section && <div className="detail-loading" role="status">Loading section...</div>}
			{section && <div className="institution-selected-detail section-detail-page-card">
				<SectionDetails section={section} onSectionUpdate={setSection}/>
			</div>}
		</section>
	);
}

function SectionDetails({
	section,
	onSectionUpdate,
	embedded = false,
}: {
	section: Section;
	onSectionUpdate: (section: Section) => void;
	embedded?: boolean;
}) {
	const [searchParams, setSearchParams] = useSearchParams();
	const activeTab = sectionTabFrom(searchParams.get('tab'));
	const [isEditing, setEditing] = useState(false);
	const [statusError, setStatusError] = useState<string>();
	const [isUpdatingStatus, setUpdatingStatus] = useState(false);

	function selectTab(tab: SectionTab): void {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			next.set('tab', tab);
			return next;
		});
	}

	function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentTab: SectionTab): void {
		const currentIndex = sectionTabList.findIndex((tab) => tab.id === currentTab);
		let nextIndex: number;
		if (event.key === 'ArrowRight') {
			nextIndex = (currentIndex + 1) % sectionTabList.length;
		} else if (event.key === 'ArrowLeft') {
			nextIndex = (currentIndex - 1 + sectionTabList.length) % sectionTabList.length;
		} else if (event.key === 'Home') {
			nextIndex = 0;
		} else if (event.key === 'End') {
			nextIndex = sectionTabList.length - 1;
		} else {
			return;
		}

		event.preventDefault();
		const nextTab = sectionTabList[nextIndex];
		selectTab(nextTab.id);
		document.getElementById(`section-tab-${nextTab.id}`)?.focus();
	}

	async function updateStatus(status: Section['status']): Promise<void> {
		setUpdatingStatus(true);
		setStatusError(undefined);
		try {
			onSectionUpdate(await updateSection(section.id, { status }));
		} catch (requestError) {
			setStatusError(requestError instanceof Error ? requestError.message : 'Section status could not be updated.');
		} finally {
			setUpdatingStatus(false);
		}
	}

	return (
		<>
			<div className={`detail-heading institution-detail-heading${embedded ? ' is-embedded' : ''}`}>
				<div className="detail-mark"><GraduationCap size={22}/></div>
				<div>
					<p className="eyebrow">{embedded ? 'Selected section' : 'Education / Sections'}</p>
					{embedded ? <h2 id={`section-detail-heading-${section.id}`}>{section.name}</h2> : <h1 id="page-title">{section.name}</h1>}
					<p className="page-description">{section.code} · {section.slug}</p>
				</div>
				<div className="institution-detail-actions">
					<span className={`status-badge status-${section.status}`}>{section.status}</span>
					{!isEditing && (
						<>
							<Button className="refresh-button" onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit</Button>
							<Button className="refresh-button" disabled={isUpdatingStatus} onClick={() => updateStatus(section.status === 'active' ? 'inactive' : 'active')} size="sm" type="button" variant="outline"><Power size={14}/>{section.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
						</>
					)}
				</div>
			</div>
			{statusError && <div className="detail-error" role="alert"><AlertCircle size={17}/>{statusError}</div>}
			{isEditing && (
				<SectionForm
					section={section}
					onCancel={() => setEditing(false)}
					onSubmit={async (input) => {
						onSectionUpdate(await updateSection(section.id, input));
						setEditing(false);
					}}
					submitLabel="Save changes"
				/>
			)}
			<div aria-label={`${section.name} sections`} className="institution-detail-tabs" role="tablist">
				{sectionTabList.map(({ id, label }) => <button
					aria-controls="section-detail-tabpanel"
					aria-selected={activeTab === id}
					id={`section-tab-${id}`}
					key={id}
					onClick={() => selectTab(id)}
					onKeyDown={(event) => handleTabKeyDown(event, id)}
					role="tab"
					tabIndex={activeTab === id ? 0 : -1}
					type="button"
				>{label}</button>)}
			</div>
			<div aria-labelledby={`section-tab-${activeTab}`} className="institution-detail-tabpanel" id="section-detail-tabpanel" role="tabpanel" tabIndex={0}>
				{activeTab === 'overview' && <div className="institution-profile-panel">
					<h2>Section profile</h2>
					<dl className="detail-grid">
						<div><dt>Institution</dt><dd><Link to={`/institutions/${section.institution.id}`}>{section.institution.name}<ExternalLink size={13}/></Link></dd></div>
						<div><dt>Status</dt><dd>{section.status}</dd></div>
						<div><dt>Section code</dt><dd>{section.code}</dd></div>
						<div><dt>Slug</dt><dd>{section.slug}</dd></div>
						<div><dt>Language</dt><dd>{section.language}</dd></div>
						<div><dt>Summary</dt><dd>{section.summary || 'No summary provided.'}</dd></div>
						<div><dt>Description</dt><dd>{section.description || 'No description provided.'}</dd></div>
					</dl>
				</div>}
				{activeTab === 'courses' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Courses</h3><p>{section.courseList.length} linked {section.courseList.length === 1 ? 'course' : 'courses'}</p></div><Link className="related-section-link" to={`/courses?institutionId=${encodeURIComponent(section.institution.id)}`}><ExternalLink size={14}/> Open full list</Link></div>
					{section.courseList.length > 0 ? <ul className="related-record-list">{section.courseList.map((course) => <li key={course.id}><Link to={`/courses/${course.id}`}>{course.name}</Link><small>{course.code} · {course.slug} · {course.courseType === 'game-based' ? 'Game-based' : 'Standard'}</small></li>)}</ul> : <p className="section-related-empty">No courses are linked to this section.</p>}
				</div>}
				{activeTab === 'instructors' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Instructors</h3><p>{section.instructorList.length} linked {section.instructorList.length === 1 ? 'instructor' : 'instructors'}</p></div><Link className="related-section-link" to={`/instructors?institutionId=${encodeURIComponent(section.institution.id)}`}><ExternalLink size={14}/> Open full list</Link></div>
					{section.instructorList.length > 0 ? <ul className="related-record-list">{section.instructorList.map((instructor) => <li key={instructor.id}><Link to={`/instructors/${instructor.id}`}>{instructor.name}</Link><small>{instructor.slug}</small></li>)}</ul> : <p className="section-related-empty">No instructors are linked to this section.</p>}
				</div>}
				{activeTab === 'section-games' && <SectionGameListingTab section={section}/>}
				{activeTab === 'taxonomy' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Taxonomy</h3><p>{section.taxonomyTermList.length} assigned {section.taxonomyTermList.length === 1 ? 'term' : 'terms'}</p></div></div>
					{section.taxonomyTermList.length > 0 ? <ul className="related-record-list">{section.taxonomyTermList.map((term) => <li key={term.id}><span>{term.label}</span><small>{term.type} · {term.slug}</small></li>)}</ul> : <p className="section-related-empty">No taxonomy terms are assigned to this section.</p>}
				</div>}
			</div>
		</>
	);
}

function SectionGameListingTab({ section }: { section: Section }) {
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [offset, setOffset] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<SectionGameListingListResponse>();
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
		setResult(undefined);
		getSectionGameListingList(debouncedSearch, offset, '', section.id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Section games could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					setLoading(false);
				}
			});

		return () => controller.abort();
	}, [section.id, offset, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	return (
		<div className="institution-related-panel">
			<div className="institution-related-heading">
				<div><h3>Section games</h3><p>Assignments for {section.name}</p></div>
				<div className="institution-related-actions">
					<Link className="related-section-link" to={`/section-game-listings?sectionId=${encodeURIComponent(section.id)}`}><ExternalLink size={14}/> Open full list</Link>
					<Button aria-label="Refresh section games" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)} size="icon" variant="outline"><RefreshCw size={15}/></Button>
				</div>
			</div>
			<div className="table-toolbar">
				<label className="search-field"><Search aria-hidden="true" size={17}/><input aria-label="Search section games" onChange={(event) => {
					setSearch(event.target.value);
					setOffset(0);
				}} placeholder="Search games or publishers" value={search}/></label>
			</div>
			<div className="table-frame">
				<div className="institution-table-header section-game-listing-table-header"><span>Game</span><span>Section</span><span>Institution</span><span>Status</span><span/></div>
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey((current) => current + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading section games" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.sectionGameListingList.length === 0 && <div className="empty-state"><div className="empty-mark"><Gamepad2 size={20}/></div><strong>No section games found</strong><p>This section has no assignments matching the current search.</p></div>}
				{!isLoading && !error && result && result.sectionGameListingList.length > 0 && <div className="institution-rows">{result.sectionGameListingList.map((listing) => {
					const state = sectionGameListingState(listing);
					return <div className="institution-row section-row section-game-listing-row" key={listing.id}>
						<div className="institution-name-cell"><div className="institution-row-mark"><Gamepad2 size={17}/></div><div><Link to={`/section-game-listings/${listing.id}`}>{listing.gameTitle}</Link><span>{listing.publisher.name} · Version {listing.publisherVersion}{gameVersionSupportSuffix(listing)} · {listing.language}</span></div></div>
						<Link className="listing-section" to={`/sections/${section.id}`}>{section.name}</Link>
						<Link className="listing-institution" to={`/institutions/${listing.institution.id}`}>{listing.institution.name}</Link>
						<span className={`listing-state state-${state}`}>{state}</span>
						<Link aria-label={`Open ${listing.gameTitle} listing`} className="row-open" to={`/section-game-listings/${listing.id}`}><ExternalLink size={15}/></Link>
					</div>;
				})}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No section games' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous section games page" disabled={offset === 0 || isLoading} onClick={() => setOffset(Math.max(0, offset - pageSize))} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next section games page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => setOffset(offset + pageSize)} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</div>
	);
}

function SectionForm({
	section,
	initialInstitutionId,
	onCancel,
	onSubmit,
	submitLabel,
}: {
	section?: Section;
	initialInstitutionId?: string;
	onCancel: () => void;
	onSubmit: (input: CreateSectionInput) => Promise<void>;
	submitLabel: string;
}) {
	const [institutions, setInstitutions] = useState<Institution[]>([]);
	const [courses, setCourses] = useState<Course[]>([]);
	const [instructors, setInstructors] = useState<Instructor[]>([]);
	const [taxonomyTerms, setTaxonomyTerms] = useState<TaxonomyTerm[]>([]);
	const [institutionId, setInstitutionId] = useState(section?.institution.id ?? initialInstitutionId ?? '');
	const [courseIdList, setCourseIdList] = useState(section?.courseList.map((course) => course.id) ?? []);
	const [instructorIdList, setInstructorIdList] = useState(section?.instructorList.map((instructor) => instructor.id) ?? []);
	const [taxonomyTermIdList, setTaxonomyTermIdList] = useState(section?.taxonomyTermList.map((term) => term.id) ?? []);
	const [name, setName] = useState(section?.name ?? '');
	const [code, setCode] = useState(section?.code ?? '');
	const [language, setLanguage] = useState(section?.language ?? 'en');
	const [slug, setSlug] = useState(section?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(section));
	const [summary, setSummary] = useState(section?.summary ?? '');
	const [description, setDescription] = useState(section?.description ?? '');
	const [error, setError] = useState<string>();
	const [isLoadingReferences, setLoadingReferences] = useState(true);
	const [isLoadingCourses, setLoadingCourses] = useState(false);
	const [isSaving, setSaving] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		Promise.all([
			getAllInstitutions(controller.signal),
			getAllInstructors(controller.signal),
			getAllTaxonomyTerms(controller.signal),
		])
			.then(([institutionList, instructorList, taxonomyTermList]) => {
				if (controller.signal.aborted) return;
				setInstitutions(institutionList);
				setInstructors(instructorList);
				setTaxonomyTerms(taxonomyTermList);
				setInstitutionId((current) => current || initialInstitutionId || institutionList.find((institution) => institution.status === 'active')?.id || '');
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Section associations could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingReferences(false);
			});

		return () => controller.abort();
	}, [initialInstitutionId]);

	useEffect(() => {
		if (!institutionId) {
			setCourses([]);
			return;
		}

		const controller = new AbortController();
		setLoadingCourses(true);
		getAllCourses(institutionId, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setCourses(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Courses could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingCourses(false);
			});

		return () => controller.abort();
	}, [institutionId]);

	const availableInstitutions = section?.status === 'inactive'
		? institutions
		: institutions.filter((institution) => institution.status === 'active');
	const availableCourses = section?.status === 'inactive'
		? courses
		: courses.filter((course) => course.status === 'active');

	function selectedIds(event: ChangeEvent<HTMLSelectElement>): string[] {
		return Array.from(event.target.selectedOptions, (option) => option.value);
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		if (courseIdList.length === 0) {
			setError('Select at least one course.');
			return;
		}
		setSaving(true);
		try {
			await onSubmit({
				code: code.trim(),
				courseIdList,
				description: description.trim() || undefined,
				institutionId,
				instructorIdList,
				language: language.trim(),
				name: name.trim(),
				slug: slug.trim(),
				summary: summary.trim() || undefined,
				taxonomyTermIdList,
			});
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Section could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<form className="institution-form" onSubmit={handleSubmit}>
			<div className="institution-form-fields">
				<label>Name<input autoComplete="off" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setName(value);
					if (!slugEdited) {
						setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
					}
				}} required value={name}/></label>
				<label>Section code<input maxLength={100} onChange={(event) => setCode(event.target.value)} required value={code}/></label>
				<label>Language<input autoComplete="off" maxLength={35} onChange={(event) => setLanguage(event.target.value)} required value={language}/></label>
				<label>Slug<input aria-label="Section slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				<label>Institution<select onChange={(event) => {
					setInstitutionId(event.target.value);
					setCourseIdList([]);
				}} required value={institutionId}>
					<option disabled value="">Select an institution</option>
					{availableInstitutions.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}{institution.status === 'inactive' ? ' (inactive)' : ''}</option>)}
				</select></label>
				<label>Courses<select aria-label="Courses" disabled={isLoadingCourses || !institutionId} multiple onChange={(event) => setCourseIdList(selectedIds(event))} required size={4} value={courseIdList}>
					{availableCourses.map((course) => <option key={course.id} value={course.id}>{course.name} ({course.code})</option>)}
				</select><span>{institutionId && !isLoadingCourses && availableCourses.length === 0 ? 'Create a course at this institution before saving the section.' : 'Select at least one course.'}</span></label>
				<label>Instructors<select aria-label="Instructors" disabled={isLoadingReferences} multiple onChange={(event) => setInstructorIdList(selectedIds(event))} size={4} value={instructorIdList}>
					{instructors.map((instructor) => <option key={instructor.id} value={instructor.id}>{instructor.name}</option>)}
				</select></label>
				<label>Taxonomy terms<select aria-label="Taxonomy terms" disabled={isLoadingReferences} multiple onChange={(event) => setTaxonomyTermIdList(selectedIds(event))} size={4} value={taxonomyTermIdList}>
					{taxonomyTerms.map((term) => <option key={term.id} value={term.id}>{term.label} ({term.type})</option>)}
				</select></label>
				<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
				<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
			</div>
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={isSaving || isLoadingReferences || isLoadingCourses || !institutionId || courseIdList.length === 0} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : submitLabel}</Button>
			</div>
		</form>
	);
}