import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ExternalLink,
	Gamepad2,
	GraduationCap,
	Pencil,
	Plus,
	Power,
	RefreshCw,
	Search,
} from 'lucide-react';
import {
	type FormEvent,
	type KeyboardEvent,
	useEffect,
	useState
} from 'react';
import {
	Link,
	Navigate,
	useLocation,
	useNavigate,
	useParams,
	useSearchParams
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminRecordPicker } from '../../components/admin-record-search';
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { AdminSortSelect } from '../../components/admin-sort-select';
import { adminTablePageSizes,AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationBreadcrumb } from '../../components/education-breadcrumb';
import { EducationDirectoryHeading } from '../../components/education-directory-heading';
import { EducationTable } from '../../components/education-table';
import {
	type Course,
	createAdminSectionGameListing,
	createSection,
	type CreateSectionInput,
	getAllCourses,
	getAllInstitutions,
	getAllInstructors,
	getAllTaxonomyTerms,
	getSection,
	getSectionGameListingList,
	getSectionList,
	getSectionRoster,
	type Institution,
	type Instructor,
	type Section,
	type SectionGameListing,
	type SectionGameListingListResponse,
	type SectionGameListingUser,
	type SectionListResponse,
	type TaxonomyTerm,
	updateSection,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import {
	courseAndSectionSortOptions,
	getAdminSort,
	scopedSectionGameSortOptions
} from '../../lib/admin-sort';
import {
	isEducationDirectoryPath,
	sectionGamesPath,
	useEducationCreate,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import {
	SectionGameListingForm,
	SectionGameListingRow,
	toCreateSectionGameListingInput,
} from '../section-game-listings/section-game-listing-pages';


type SectionTab = 'overview' | 'people' | 'games';

const sectionTabList: { id: SectionTab; label: string }[] = [
	{ id: 'games', label: 'Game listings' },
	{ id: 'overview', label: 'Overview' },
	{ id: 'people', label: 'People' },
];

function sectionTabFrom(value: string | null): SectionTab {
	if (value === 'instructors') return 'people';
	if (value === 'section-games') return 'games';
	return sectionTabList.find((tab) => tab.id === value)?.id ?? 'overview';
}

export function SectionListPage() {
	const { params, update } = useAdminFilters();
	const institutionId = params.get('institutionId') ?? '';
	const courseId = params.get('courseId') ?? '';
	const navigate = useNavigate();
	const { back, fromHere } = useEducationNavigation();
	const { search, setSearch, offset, setOffset, limit, setLimit, statusFilter, setStatusFilter, sort, setSort } = useEducationListFilters();
	const sortOrder = getAdminSort(sort, courseAndSectionSortOptions);
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useEducationCreate();
	const [result, setResult] = useState<AdminListPage<SectionListResponse>>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (isSearchPending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getSectionList(debouncedSearch, offset, statusFilter, institutionId, controller.signal, limit, courseId, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit });
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'Sections could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [courseId, institutionId, offset, limit, reloadKey, isSearchPending, statusFilter, debouncedSearch, sortOrder]);

	const loading = isLoading || isSearchPending;
	const total = result?.totalItemCount ?? 0;
	const hasFilters = Boolean(search || statusFilter || institutionId || courseId);
	const selectedId = params.get('selectedId');

	if (selectedId && !isCreateOpen) {
		const directory = new URLSearchParams(params);
		directory.delete('selectedId');
		directory.delete('tab');
		fromHere.educationBack.path = directory.size ? '/sections?' + directory : '/sections';
		const detail = new URLSearchParams({ tab: sectionTabFrom(params.get('tab')) });
		if (courseId) detail.set('courseId', courseId);
		return <Navigate replace state={fromHere} to={'/sections/' + encodeURIComponent(selectedId) + '?' + detail}/>;
	}

	return (
		<section className="page-content assignment-list-page education-page" aria-labelledby="page-title">
			<EducationDirectoryHeading path="/sections">
				<Button aria-label="Refresh sections" disabled={loading} onClick={() => setReloadKey((key) => key + 1)}
					size="icon" variant="outline"><RefreshCw aria-hidden="true" size={15}/></Button>
				<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add section</Button>
			</EducationDirectoryHeading>
			{back && !isEducationDirectoryPath(back.path) && <nav aria-label="Education navigation" className="education-return-links">
				<Link className="back-link" state={back.state} to={back.path}><ArrowLeft aria-hidden="true" size={15}/> Back to previous view</Link>
			</nav>}
			{isCreateOpen && <SectionForm
				initialInstitutionId={institutionId || undefined}
				initialCourseId={courseId || undefined}
				onCancel={() => setCreateOpen(false)}
				onSubmit={async (input) => {
					const section = await createSection(input);
					const scopedCourse = section.courseList.find((item) => item.id === courseId);
					setCreateOpen(false);
					navigate(sectionGamesPath(section.id, scopedCourse?.id), { state: fromHere });
				}}
				submitLabel="Create section"
			/>}
			<div className="assignment-list-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field"><Search aria-hidden="true" size={17}/>
						<input aria-label="Search sections" onChange={(event) => setSearch(event.target.value)} placeholder="Search by section name or code" type="search" value={search}/>
					</label>
				</div>
				<AdminSecondaryFilters count={[statusFilter, institutionId, courseId].filter(Boolean).length}>
					<div className="assignment-list-filter-controls">
						<label className="status-filter">Status<select aria-label="Filter by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
							<option value="">All statuses</option>
							<option value="active">Active</option>
							<option value="inactive">Inactive</option>
						</select></label>
						<AdminSortSelect options={courseAndSectionSortOptions} value={sortOrder} onChange={setSort}/>
						{hasFilters && <Button onClick={() => update({ institutionId: '', courseId: '', q: '', status: '', offset: '' })}
							size="sm" type="button" variant="ghost">Clear filters</Button>}
					</div>
					<div className="assignment-list-filter-controls assignment-list-record-filters">
						<AdminRecordPicker clearable emptyLabel="All institutions" kind="institutions" label="Institution" value={institutionId}
							onChange={(record) => update({ institutionId: record?.id ?? '', courseId: '', offset: '' })}/>
						<AdminRecordPicker clearable emptyLabel="All courses" institutionId={institutionId} kind="courses" label="Course" value={courseId}
							onChange={(record) => update({ courseId: record?.id ?? '', offset: '' })}/>
					</div>
				</AdminSecondaryFilters>
			</div>
			{(total > 0 || offset > 0) && <AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? limit} requestedLimit={limit} total={total} onOffset={setOffset} onLimit={setLimit} loading={loading || Boolean(error)}/>}
			<div className="table-frame">
				<AdminListStatus loading={loading} rowCount={result?.sectionList.length} label="sections" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!loading && !error && result?.sectionList.length === 0 && <div className="empty-state">
					<div className="empty-mark"><GraduationCap size={20}/></div>
					<strong>{hasFilters ? 'No matching sections' : 'No sections yet'}</strong>
					{hasFilters && <p>Try another search or clear the filters.</p>}
				</div>}
				{result && result.sectionList.length > 0 && <EducationTable label="Sections" records={result.sectionList}
					getId={(section) => section.id} sort={sortOrder} setSort={setSort}
					columns={[
						{ label: 'Section', sort: ['', 'name-desc'], cell: (section) => <Link className="education-record-link" state={fromHere} to={sectionGamesPath(section.id, courseId || undefined)}>{section.name}</Link> },
						{ label: 'Courses', cell: (section) => section.courseList.map(({ name }) => name).join(', ') || '—' },
						{ label: 'Institution', cell: (section) => <Link state={fromHere} to={`/institutions/${section.institution.id}?tab=sections`}>{section.institution.name}</Link> },
						{ label: 'Status', cell: (section) => <span className={`status-badge status-${section.status}`}>{section.status}</span> },
					]}
				/>}
			</div>
		</section>
	);
}

export function SectionDetailPage() {
	const { id = '' } = useParams();
	const { back: educationBack, ancestorTo } = useEducationNavigation();
	const { back: adminBack } = useAdminNavigation();
	const back = adminBack ?? educationBack;
	const [section, setSection] = useState<Section>();
	const [error, setError] = useState<string>();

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

	const institution = section && ancestorTo(`/institutions/${section.institution.id}?tab=sections`);
	const returnsToInstitution = institution && back?.path === institution.path;
	const returnLink = returnsToInstitution ? undefined : back;
	let returnLabel = 'Back to previous view';
	if (returnLink?.path.startsWith('/courses/')) returnLabel = 'Back to course';
	else if (returnLink?.path.startsWith('/section-game-listings')) returnLabel = 'Back to game listings';
	else if (returnLink?.path.startsWith('/sections?') || returnLink?.path === '/sections') returnLabel = 'Back to sections';

	return (
		<section className="page-content education-page" aria-labelledby="page-title">
			<nav aria-label="Education navigation" className="education-return-links">
				{returnLink && <Link className="back-link" state={returnLink.state} to={returnLink.path}><ArrowLeft aria-hidden="true" size={15}/> {returnLabel}</Link>}
				{institution && <Link className="back-link" state={institution.state} to={institution.path}><ArrowLeft aria-hidden="true" size={15}/> Back to institution</Link>}
				{!returnLink && !institution && <Link className="back-link" to="/institutions"><ArrowLeft aria-hidden="true" size={15}/> Institutions</Link>}
			</nav>
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !section && <div className="detail-loading" role="status">Loading section...</div>}
			{section && <div className="institution-selected-detail section-detail-page-card">
				<SectionDetails key={section.id} section={section} onSectionUpdate={setSection}/>
			</div>}
		</section>
	);
}

function SectionDetails({
	section,
	onSectionUpdate,
}: {
	section: Section;
	onSectionUpdate: (section: Section) => void;
}) {
	const [searchParams, setSearchParams] = useSearchParams();
	const activeTab = sectionTabFrom(searchParams.get('tab') ?? 'games');
	const { state } = useLocation();
	const { fromHere } = useEducationNavigation();
	const requestedCourseId = searchParams.get('courseId');
	const parentCourse = section.courseList.find((course) => course.id === requestedCourseId);
	const staleCourse = Boolean(requestedCourseId && !parentCourse);
	const [isEditing, setEditing] = useState(false);
	const [statusError, setStatusError] = useState<string>();
	const [isUpdatingStatus, setUpdatingStatus] = useState(false);

	function selectTab(tab: SectionTab, assign = false): void {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			next.set('tab', tab);
			if (assign) next.set('assign', '1');
			else next.delete('assign');
			return next;
		}, { state });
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
			<div className={"detail-heading institution-detail-heading education-record-heading"}>
				<div className="detail-mark"><GraduationCap size={22}/></div>
				<div>
					<EducationBreadcrumb current={section.name} items={[
						{ label: section.institution.name, path: `/institutions/${section.institution.id}?tab=${parentCourse ? 'courses' : 'sections'}` },
						...(parentCourse ? [{ label: parentCourse.name, path: '/courses/' + parentCourse.id }] : []),
					]}/>
					<h1 id="page-title">{section.name}</h1>
					<p className="page-description">{section.code} · {section.language.toUpperCase()}</p>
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
					<div className="institution-related-heading"><h2>Section profile</h2>{section.status === 'active' && <Button onClick={() => selectTab('games', true)} size="sm" type="button"><Plus size={15}/> Assign a game</Button>}</div>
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
				{activeTab === 'overview' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Courses</h3><p>{section.courseList.length} linked {section.courseList.length === 1 ? 'course' : 'courses'}</p></div><Link className="related-section-link" to={`/courses?institutionId=${encodeURIComponent(section.institution.id)}`}><ExternalLink size={14}/> Open full list</Link></div>
					{section.courseList.length > 0 ? <ul className="related-record-list">{section.courseList.map((course) => <li key={course.id}><Link state={fromHere} to={`/courses/${course.id}`}>{course.name}</Link><small>{course.code} · {course.slug} · {course.courseType === 'game-based' ? 'Game-based' : 'Standard'}</small></li>)}</ul> : <p className="section-related-empty">No courses are linked to this section.</p>}
				</div>}
				{activeTab === 'people' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Instructors</h3><p>{section.instructorList.length} linked {section.instructorList.length === 1 ? 'instructor' : 'instructors'}</p></div><Link className="related-section-link" to={`/instructors?institutionId=${encodeURIComponent(section.institution.id)}`}><ExternalLink size={14}/> Open full list</Link></div>
					{section.instructorList.length > 0 ? <ul className="related-record-list">{section.instructorList.map((instructor) => <li key={instructor.id}><Link state={fromHere} to={`/instructors/${instructor.id}`}>{instructor.name}</Link><small>{instructor.slug}</small></li>)}</ul> : <p className="section-related-empty">No instructors are linked to this section.</p>}
				</div>}
				{activeTab === 'people' && <SectionLearnerRoster key={section.id} sectionId={section.id}/>}
				{activeTab === 'games' && <SectionGameListingTab section={section} course={parentCourse} staleCourse={staleCourse}/>}
				{activeTab === 'overview' && <div className="institution-related-panel">
					<div className="institution-related-heading"><div><h3>Taxonomy</h3><p>{section.taxonomyTermList.length} assigned {section.taxonomyTermList.length === 1 ? 'term' : 'terms'}</p></div></div>
					{section.taxonomyTermList.length > 0 ? <ul className="related-record-list">{section.taxonomyTermList.map((term) => <li key={term.id}><span>{term.label}</span><small>{term.type} · {term.slug}</small></li>)}</ul> : <p className="section-related-empty">No taxonomy terms are assigned to this section.</p>}
				</div>}
			</div>
		</>
	);
}

function SectionLearnerRoster({ sectionId }: { sectionId: string }) {
	const [users, setUsers] = useState<SectionGameListingUser[]>();
	const [error, setError] = useState<string>();
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		getSectionRoster(sectionId, controller.signal)
			.then((result) => {
				if (!controller.signal.aborted) setUsers(result);
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'The roster could not be loaded.');
			});
		return () => controller.abort();
	}, [sectionId, attempt]);

	return <section className="institution-related-panel" aria-labelledby="section-roster-title">
		<div className="institution-related-heading"><div>
			<h3 id="section-roster-title">Game acquisition roster{users && ` (${users.length})`}</h3>
			<p>Includes people who acquired at least one game in this section.</p>
		</div></div>
		{error && <div className="inline-error" role="alert">{error}<Button onClick={() => {
			setError(undefined);
			setAttempt((current) => current + 1);
		}} size="sm" type="button" variant="outline">Try again</Button></div>}
		{!users && !error && <p role="status">Loading game acquisition roster…</p>}
		{users?.length === 0 && <p className="section-related-empty">No users have acquired a game in this section.</p>}
		{Boolean(users?.length) && <ul className="related-record-list">{users?.map((user) => {
			const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
			return <li key={user.id}><span>{name || user.email}</span>{name && <small>{user.email}</small>}</li>;
		})}</ul>}
	</section>;
}

function SectionGameListingTab({ section, course, staleCourse }: {
	section: Section;
	course?: Section['courseList'][number];
	staleCourse: boolean;
}) {
	const { search, setSearch, offset: requestedOffset, setOffset, statusFilter, setStatusFilter, sort, setSort } = useEducationListFilters('games-');
	const sortOrder = getAdminSort(sort, scopedSectionGameSortOptions);
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const { fromHere } = useEducationNavigation();
	const pricingFilter = params.get('games-pricing') ?? '';
	const limit = adminTablePageSizes.find((size) => size === Number(params.get('games-limit'))) ?? adminTablePageSizes[0];
	const offset = Math.floor(requestedOffset / limit) * limit;
	const [createdListing, setCreatedListing] = useState<SectionGameListing>();
	const isAssigning = !staleCourse && params.get('assign') === '1' && section.status === 'active';

	function changePricingOrPageSize(key: 'games-pricing' | 'games-limit', value: string) {
		const next = new URLSearchParams(params);
		if (value) next.set(key, value);
		else next.delete(key);
		next.delete('games-offset');
		setParams(next, { state });
	}

	function changeCourse(courseId: string) {
		const next = new URLSearchParams(params);
		if (courseId) next.set('courseId', courseId);
		else next.delete('courseId');
		next.delete('games-offset');
		next.delete('assign');
		setCreatedListing(undefined);
		setParams(next, { state });
	}

	function toggleAssign(open: boolean) {
		const next = new URLSearchParams(params);
		if (open) next.set('assign', '1');
		else next.delete('assign');
		if (open) {
			setCreatedListing(undefined);
			if (staleCourse) {
				next.delete('courseId');
				next.delete('games-offset');
			}
		}
		setParams(next, { replace: true, state });
	}
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<SectionGameListingListResponse> & { courseId?: string }>();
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
		getSectionGameListingList(debouncedSearch, offset, '', section.id, controller.signal, limit, undefined, undefined, {
			courseId: course?.id,
			availability: statusFilter,
			pricing: pricingFilter,
			sort: sortOrder,
		})
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, courseId: course?.id });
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
	}, [section.id, course?.id, offset, limit, reloadKey, isSearchPending, debouncedSearch, sortOrder, statusFilter, pricingFilter]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const loading = isLoading || isSearchPending;
	const hasFilters = Boolean(search || statusFilter || pricingFilter);

	return (
		<div className="institution-related-panel">
			<div className="education-list-heading">
				<h2>Game listings</h2>
				<div className="institution-heading-actions">
					<Button aria-label="Refresh section games" disabled={loading} onClick={() => setReloadKey((current) => current + 1)}
						size="icon" type="button" variant="outline"><RefreshCw size={15}/></Button>
					{section.status === 'active' && !isAssigning && <Button onClick={() => toggleAssign(true)} size="sm" type="button"><Plus size={15}/> Assign a game</Button>}
				</div>
			</div>
			{staleCourse && <p role="status">This course is no longer linked to the section. Showing listings for all courses.</p>}
			{createdListing && <p role="status"><Link state={fromHere} to={'/section-game-listings/' + createdListing.id}>{createdListing.gameTitle}</Link> was assigned.</p>}
			{isAssigning && <SectionGameListingForm description={section.name}
				fixedSection={section}
				fixedCourseId={course?.id}
				overlapHelp={course && <Link to={sectionGamesPath(section.id)} state={state}>View all game listings for this section</Link>}
				initialSectionId={section.id}
				initialGameVersionId=""
				institutionId={section.institution.id}
				onCancel={() => toggleAssign(false)}
				onSubmit={async (input) => {
					const listing = await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
					toggleAssign(false);
					setCreatedListing(listing);
					setReloadKey((current) => current + 1);
				}}
			/>}
			<div className="table-toolbar education-table-toolbar">
				<label className="search-field"><Search aria-hidden="true" size={17}/><input aria-label="Search section games" onChange={(event) => {
					setSearch(event.target.value);
				}} placeholder="Search games" type="search" value={search}/></label>
				<AdminSecondaryFilters count={[course?.id, statusFilter, pricingFilter].filter(Boolean).length}>
					{(course || section.courseList.length > 1) && <label className="status-filter">Course<select aria-label="Filter game listings by course"
						value={course?.id ?? ''} onChange={(event) => changeCourse(event.target.value)}>
						<option value="">All courses</option>
						{section.courseList.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
					</select></label>}
					<label className="status-filter">Availability<select aria-label="Filter game listing availability" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
						<option value="">All statuses</option>
						<option value="live">Available now</option>
						<option value="draft">Draft with open window</option>
						<option value="scheduled">Scheduled</option>
						<option value="blocked">Blocked</option>
						<option value="closed">Window closed</option>
					</select></label>
					<label className="status-filter">Pricing<select aria-label="Filter game listing pricing" value={pricingFilter}
						onChange={(event) => changePricingOrPageSize('games-pricing', event.target.value)}>
						<option value="">All pricing</option>
						<option value="missing">Needs pricing</option>
						<option value="complete">Price set</option>
					</select></label>
					<AdminSortSelect options={scopedSectionGameSortOptions} value={sortOrder} onChange={setSort}/>
					{hasFilters && <Button onClick={() => {
						const next = new URLSearchParams(params);
						for (const key of ['games-q', 'games-status', 'games-pricing', 'games-offset']) next.delete(key);
						setParams(next, { state });
					}} size="sm" type="button" variant="ghost">Clear filters</Button>}
				</AdminSecondaryFilters>
			</div>
			{(totalItemCount > 0 || offset > 0) && <AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? limit} requestedLimit={limit} total={totalItemCount} onOffset={setOffset}
				onLimit={(value) => changePricingOrPageSize('games-limit', String(value))} loading={loading || Boolean(error)}/>}
			<div className="table-frame section-assignment-list">
				<AdminListStatus loading={loading} rowCount={result?.sectionGameListingList.length} label="section games" error={error} onRetry={() => setReloadKey((current) => current + 1)}/>
				{!loading && !error && result?.sectionGameListingList.length === 0 && <div className="empty-state"><div className="empty-mark"><Gamepad2 size={20}/></div><strong>No matching game listings</strong><p>{course ? 'No listings match this course and the current filters.' : 'No listings match the current filters.'}</p></div>}
				{result && result.sectionGameListingList.length > 0 && <>
					<div className="assignment-list-columns">
						<button className="education-sort-heading" type="button" onClick={() => setSort(sortOrder === 'game-asc' ? 'game-desc' : 'game-asc')}>
							Game {sortOrder === 'game-asc' ? '↑' : sortOrder === 'game-desc' ? '↓' : '↕'}
						</button>
						<span>Price and license</span><span>Publication and availability</span><span>Actions</span>
					</div>
					<ul aria-label="Section game listings" className="assignment-list">
						{result.sectionGameListingList.map((listing) => <SectionGameListingRow key={listing.id} sectionGameListing={listing}
							sectionContext={{ courseName: result.courseId ? undefined : section.courseList.find(({ id }) => id === listing.courseId)?.name ?? 'No linked course' }}/>)}
					</ul>
				</>}
			</div>
		</div>
	);
}

function SectionOptionList({ label, options, selection, onChange, unavailable }: {
	label: string;
	options: { id: string; label: string; detail?: string }[];
	selection: string[];
	onChange: (selection: string[]) => void;
	unavailable?: string;
}) {
	const [query, setQuery] = useState('');
	const search = query.trim().toLowerCase();
	const visibleOptions = options.filter(({ label, detail }) => `${label} ${detail ?? ''}`.toLowerCase().includes(search));

	return (
		<fieldset className="section-option-field">
			<legend>{label}</legend>
			{unavailable ? <p className="section-option-empty">{unavailable}</p> : <>
				<div className="section-option-toolbar">
					{options.length > 6 && <input aria-label={`Search ${label.toLowerCase()}`} type="search" placeholder="Search…" value={query} onChange={(event) => {
						event.stopPropagation();
						setQuery(event.target.value);
					}}/>}
					<span>{selection.length} selected</span>
				</div>
				{visibleOptions.length ? <ul className="section-option-list">
					{visibleOptions.map((option) => <li key={option.id}>
						<label>
							<input type="checkbox" checked={selection.includes(option.id)} onChange={(event) => onChange(
								event.target.checked ? [...selection, option.id] : selection.filter((id) => id !== option.id),
							)}/>
							<span>{option.label}{option.detail && <small>{option.detail}</small>}</span>
						</label>
					</li>)}
				</ul> : <p className="section-option-empty">No matches found.</p>}
			</>}
		</fieldset>
	);
}

export function SectionForm({
	section,
	fixedCourse,
	fixedInstitution,
	initialInstitutionId,
	initialCourseId,
	onCancel,
	onSubmit,
	submitLabel,
}: {
	section?: Section;
	fixedCourse?: Course;
	fixedInstitution?: Institution;
	initialInstitutionId?: string;
	initialCourseId?: string;
	onCancel: () => void;
	onSubmit: (input: CreateSectionInput) => Promise<void>;
	submitLabel: string;
}) {
	const [institutions, setInstitutions] = useState<Institution[]>([]);
	const [courses, setCourses] = useState<Course[]>([]);
	const [instructors, setInstructors] = useState<Instructor[]>([]);
	const [taxonomyTerms, setTaxonomyTerms] = useState<TaxonomyTerm[]>([]);
	const institutionScope = fixedCourse?.institution ?? fixedInstitution;
	const [institutionId, setInstitutionId] = useState(institutionScope?.id ?? section?.institution.id ?? initialInstitutionId ?? '');
	const [courseIdList, setCourseIdList] = useState(section?.courseList.map((course) => course.id) ?? (initialCourseId ? [initialCourseId] : []));
	const selectedCourseIds = fixedCourse ? [fixedCourse.id] : courseIdList;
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
	const [dirty, setDirty] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		Promise.all([
			institutionScope ? Promise.resolve([]) : getAllInstitutions(controller.signal),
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
	}, [institutionScope, initialInstitutionId]);

	useEffect(() => {
		if (fixedCourse) return;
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
	}, [fixedCourse, institutionId]);

	const availableInstitutions = section?.status === 'inactive'
		? institutions
		: institutions.filter((institution) => institution.status === 'active');
	const availableCourses = section?.status === 'inactive'
		? courses
		: courses.filter((course) => course.status === 'active');

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		if (selectedCourseIds.length === 0) {
			setError('Select at least one course.');
			return;
		}
		setSaving(true);
		try {
			await onSubmit({
				code: code.trim(),
				courseIdList: selectedCourseIds,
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

	const courseUnavailable = !institutionId ? 'Select an institution to see its courses.'
		: isLoadingCourses || isLoadingReferences ? 'Loading courses…'
			: availableCourses.length === 0 ? 'This institution needs a course before you can save the section.' : undefined;

	return (
		<Modal title={section ? 'Edit section' : 'Create section'} description={section?.name} closeLabel="Close section editor"
			className="section-editor-modal" busy={isSaving} onClose={onCancel}
			discard={dirty ? { message: 'Discard your unsaved section changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="section-editor" onSubmit={handleSubmit} onChange={() => setDirty(true)}>
				<fieldset className="section-editor-group" disabled={isSaving}>
					<legend>Section details</legend>
					<div className="institution-form-fields">
						<label>Name<input autoComplete="off" maxLength={160} onChange={(event) => {
							const value = event.target.value;
							setName(value);
							if (!slugEdited) {
								setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
							}
						}} required value={name}/></label>
						<label>Section code<input maxLength={100} onChange={(event) => setCode(event.target.value)} required value={code}/></label>
						<label>Slug<input aria-label="Section slug" maxLength={160} onChange={(event) => {
							setSlugEdited(true);
							setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
						}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
						<label>Language<input autoComplete="off" maxLength={35} onChange={(event) => setLanguage(event.target.value)} required value={language}/></label>
					</div>
				</fieldset>

				<fieldset className="section-editor-group" disabled={isSaving}>
					<legend>Institution and courses</legend>
					{fixedCourse ? <dl className="section-listing-facts">
						<div><dt>Institution</dt><dd>{fixedCourse.institution.name}</dd></div>
						<div><dt>Course</dt><dd>{fixedCourse.name}</dd></div>
					</dl> : <>
						{institutionScope ? <dl className="section-listing-facts">
							<div><dt>Institution</dt><dd>{institutionScope.name}</dd></div>
						</dl> : <div className="institution-form-fields">
							<label className="institution-form-description">Institution<select onChange={(event) => {
								setLoadingCourses(true);
								setInstitutionId(event.target.value);
								setCourseIdList([]);
							}} disabled={isLoadingReferences} required value={institutionId}>
								<option disabled value="">{isLoadingReferences ? 'Loading institutions…' : 'Select an institution'}</option>
								{availableInstitutions.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}{institution.status === 'inactive' ? ' (inactive)' : ''}</option>)}
							</select></label>
						</div>}
						<SectionOptionList key={institutionId} label="Courses" options={availableCourses.map((course) => ({ id: course.id, label: course.name, detail: course.code }))}
							selection={courseIdList} onChange={setCourseIdList} unavailable={courseUnavailable}/>
						{!courseUnavailable && <p className="section-editor-help">Select at least one course.</p>}
					</>}
				</fieldset>

				<fieldset className="section-editor-group" disabled={isSaving}>
					<legend>Instructors and taxonomy</legend>
					<div className="section-option-columns">
						<SectionOptionList label="Instructors" options={instructors.map((instructor) => ({ id: instructor.id, label: instructor.name }))}
							selection={instructorIdList} onChange={setInstructorIdList}
							unavailable={isLoadingReferences ? 'Loading instructors…' : instructors.length === 0 ? 'No instructors available.' : undefined}/>
						<SectionOptionList label="Taxonomy terms" options={taxonomyTerms.map((term) => ({ id: term.id, label: term.label, detail: term.type }))}
							selection={taxonomyTermIdList} onChange={setTaxonomyTermIdList}
							unavailable={isLoadingReferences ? 'Loading taxonomy terms…' : taxonomyTerms.length === 0 ? 'No taxonomy terms available.' : undefined}/>
					</div>
				</fieldset>

				<fieldset className="section-editor-group" disabled={isSaving}>
					<legend>Catalog content</legend>
					<div className="institution-form-fields">
						<label className="institution-form-description">Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
						<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
					</div>
				</fieldset>
				<div className="section-editor-footer">
					{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
					<Button disabled={isSaving || isLoadingReferences || isLoadingCourses || !institutionId || selectedCourseIds.length === 0} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving…' : submitLabel}</Button>
				</div>
			</form>
		</Modal>
	);
}
