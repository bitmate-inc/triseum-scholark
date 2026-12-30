import { Button, buttonVariants } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Building2,
	Check,
	ExternalLink,
	GraduationCap,
	Mail,
	Pencil,
	Plus,
	Power,
	RefreshCw,
	Search,
	Users,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	type KeyboardEvent,
	type ReactNode,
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
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { AdminSortSelect } from '../../components/admin-sort-select';
import { AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationBreadcrumb } from '../../components/education-breadcrumb';
import { EducationDirectoryHeading } from '../../components/education-directory-heading';
import { type EducationColumn, EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	type Course,
	createCourse,
	createInstitution,
	type CreateInstitutionInput,
	createSection,
	getCourseList,
	getInstitution,
	getInstitutionList,
	getInstructorList,
	getSectionList,
	type Institution,
	type InstitutionListResponse,
	type InstructorListItem,
	type Section,
	updateInstitution,
} from '../../lib/admin-api';
import {
	getAdminSort,
	institutionSortOptions,
	scopedCourseAndSectionSortOptions
} from '../../lib/admin-sort';
import {
	sectionGamesPath,
	useEducationCreate,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { CourseForm } from '../courses/course-pages';
import { SectionGameListingList } from '../section-game-listings/section-game-listing-pages';
import { SectionForm } from '../sections/section-pages';


type InstitutionTab = 'overview' | 'sections' | 'courses' | 'instructors' | 'section-games';

const institutionTabList: { id: InstitutionTab; label: string }[] = [
	{ id: 'courses', label: 'Courses' },
	{ id: 'sections', label: 'Sections' },
	{ id: 'section-games', label: 'Game listings' },
	{ id: 'instructors', label: 'Instructors' },
	{ id: 'overview', label: 'Overview' },
];

const educationStatusOptions = [
	{ label: 'Active', value: 'active' },
	{ label: 'Inactive', value: 'inactive' },
];

interface InstitutionRelatedPage<TItem> {
	itemList: TItem[];
	totalItemCount: number;
}

type InstitutionRelatedPageLoader<TItem> = (
	institutionId: string,
	query: string,
	offset: number,
	status: string,
	signal: AbortSignal,
	limit: number,
	sort?: string,
) => Promise<InstitutionRelatedPage<TItem>>;

function institutionTabFrom(value: string | null): InstitutionTab {
	return institutionTabList.find((tab) => tab.id === value)?.id ?? 'courses';
}

async function loadInstitutionSections(
	institutionId: string,
	query: string,
	offset: number,
	status: string,
	signal: AbortSignal,
	limit: number,
	sort?: string,
): Promise<InstitutionRelatedPage<Section>> {
	const result = await getSectionList(query, offset, status, institutionId, signal, limit, undefined, sort);
	return { itemList: result.sectionList, totalItemCount: result.totalItemCount };
}

async function loadInstitutionCourses(
	institutionId: string,
	query: string,
	offset: number,
	status: string,
	signal: AbortSignal,
	limit: number,
	sort?: string,
): Promise<InstitutionRelatedPage<Course>> {
	const result = await getCourseList(query, offset, status, institutionId, signal, limit, sort);
	return { itemList: result.courseList, totalItemCount: result.totalItemCount };
}

async function loadInstitutionInstructors(
	institutionId: string,
	query: string,
	offset: number,
	_status: string,
	signal: AbortSignal,
	limit: number,
): Promise<InstitutionRelatedPage<InstructorListItem>> {
	const result = await getInstructorList(query, offset, institutionId, signal, limit);
	return { itemList: result.instructorList, totalItemCount: result.totalItemCount };
}

export function InstitutionListPage() {
	const [params] = useSearchParams();
	const { fromHere } = useEducationNavigation();
	const navigate = useNavigate();
	const { search, setSearch, offset, setOffset, limit, setLimit, statusFilter, setStatusFilter, sort, setSort, clearFilters } = useEducationListFilters();
	const sortOrder = getAdminSort(sort, institutionSortOptions);
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [result, setResult] = useState<AdminListPage<InstitutionListResponse>>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (isSearchPending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getInstitutionList(debouncedSearch, offset, statusFilter, controller.signal, limit, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sortOrder });
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'Institutions could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [offset, limit, reloadKey, isSearchPending, statusFilter, debouncedSearch, sortOrder]);

	const loading = isLoading || isSearchPending;
	const total = result?.totalItemCount ?? 0;
	const hasFilters = Boolean(search || statusFilter);
	const selectedId = params.get('selectedId');

	if (selectedId) {
		const detailParams = new URLSearchParams();
		const listParams = new URLSearchParams(params);
		listParams.delete('selectedId');
		for (const [key, value] of params) {
			if (key === 'tab' || key.startsWith('related-')) {
				detailParams.set(key, value);
				listParams.delete(key);
			}
		}
		fromHere.educationBack.path = listParams.size ? '/institutions?' + listParams : '/institutions';
		return <Navigate replace state={fromHere} to={'/institutions/' + encodeURIComponent(selectedId) + (detailParams.size ? '?' + detailParams : '')}/>;
	}


	return (
		<section className="page-content education-page assignment-list-page" aria-labelledby="page-title">
			<EducationDirectoryHeading path="/institutions">
				<Button aria-label="Refresh institutions" disabled={loading} onClick={() => setReloadKey((current) => current + 1)} size="icon" variant="outline"><RefreshCw aria-hidden="true" size={15}/></Button>
				<Button onClick={() => setCreateOpen(true)} size="sm"><Plus aria-hidden="true" size={14}/> Add institution</Button>
			</EducationDirectoryHeading>
			{isCreateOpen && <InstitutionForm
				onCancel={() => setCreateOpen(false)}
				onSubmit={async (input) => {
					const institution = await createInstitution(input);
					navigate('/institutions/' + institution.id, { state: fromHere });
				}}
				submitLabel="Create institution"
			/>}
			<div className="assignment-list-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field"><Search aria-hidden="true" size={17}/>
						<input aria-label="Search institutions" onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or slug" type="search" value={search}/>
					</label>
					<AdminSecondaryFilters count={[statusFilter].filter(Boolean).length}>
						<label className="status-filter">Status<select aria-label="Filter institutions by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
							<option value="">All statuses</option>
							{educationStatusOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
						</select></label>
						<AdminSortSelect options={institutionSortOptions} value={result?.sort ?? sortOrder} onChange={setSort}/>
					</AdminSecondaryFilters>
					{hasFilters && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
				</div>
			</div>
			<AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? limit} requestedLimit={limit} total={total} onOffset={setOffset} onLimit={setLimit} loading={loading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame">
					<AdminListStatus loading={loading} rowCount={result?.institutionList.length} label="institutions" error={error} onRetry={() => setReloadKey((current) => current + 1)}/>
					{!loading && !error && result?.institutionList.length === 0 && <div className="empty-state">
						<div className="empty-mark"><Building2 aria-hidden="true" size={20}/></div>
						<strong>{hasFilters ? 'No matching institutions' : 'No institutions yet'}</strong>
						<p>{hasFilters ? 'Try another search or clear the filters.' : 'Add an institution to start organizing courses and sections.'}</p>
					</div>}
					{result && result.institutionList.length > 0 && <EducationTable label="Institutions"
						records={result.institutionList} getId={(institution) => institution.id} sort={result.sort ?? ''} setSort={setSort}
						columns={[
							{ label: 'Institution', sort: ['', 'name-desc'], cell: (institution) => <Link className="education-record-link" state={fromHere} to={'/institutions/' + institution.id}>{institution.name}</Link> },
							{
								label: 'Website', cell: (institution) => institution.websiteUrl
									? <a href={institution.websiteUrl} rel="noreferrer" target="_blank">{institution.websiteUrl}</a> : <span className="education-muted">—</span>
							},
							{ label: 'Status', sort: ['status-asc', 'status-desc'], cell: (institution) => <span className={'status-badge status-' + institution.status}>{institution.status}</span> },
						]}
					/>}
				</div>
			</AdminTablePagination>
		</section>
	);
}

export function InstitutionDetailPage() {
	const { id = '' } = useParams();
	const { back } = useEducationNavigation();
	const [institution, setInstitution] = useState<Institution>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		setInstitution(undefined);
		setError(undefined);
		getInstitution(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setInstitution(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Institution details could not be loaded.');
			});

		return () => controller.abort();
	}, [id]);

	return (
		<section className="page-content education-page" aria-labelledby="page-title">
			{!institution && <Link className="back-link" state={back?.state} to={back?.path ?? '/institutions'}><ArrowLeft size={15}/> Institutions</Link>}
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !institution && <div className="detail-loading" role="status">Loading institution...</div>}
			{institution && <InstitutionDetails key={institution.id} institution={institution} onInstitutionUpdate={setInstitution}/>}
		</section>
	);
}

function InstitutionDetails({
	institution,
	onInstitutionUpdate,
}: {
	institution: Institution;
	onInstitutionUpdate: (institution: Institution) => void;
}) {
	const [searchParams, setSearchParams] = useSearchParams();
	const { fromHere } = useEducationNavigation();
	const { state } = useLocation();
	const activeTab = institutionTabFrom(searchParams.get('tab'));
	const [creating, setCreating] = useEducationCreate();
	const navigate = useNavigate();
	const [isEditing, setEditing] = useState(false);
	const [statusError, setStatusError] = useState<string>();
	const [isUpdatingStatus, setUpdatingStatus] = useState(false);

	function selectTab(tab: InstitutionTab): void {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			next.set('tab', tab);
			next.delete('create');
			return next;
		}, { state });
	}

	function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentTab: InstitutionTab): void {
		const currentIndex = institutionTabList.findIndex((tab) => tab.id === currentTab);
		let nextIndex: number;
		if (event.key === 'ArrowRight') {
			nextIndex = (currentIndex + 1) % institutionTabList.length;
		} else if (event.key === 'ArrowLeft') {
			nextIndex = (currentIndex - 1 + institutionTabList.length) % institutionTabList.length;
		} else if (event.key === 'Home') {
			nextIndex = 0;
		} else if (event.key === 'End') {
			nextIndex = institutionTabList.length - 1;
		} else {
			return;
		}

		event.preventDefault();
		const nextTab = institutionTabList[nextIndex];
		selectTab(nextTab.id);
		document.getElementById(`institution-tab-${nextTab.id}`)?.focus();
	}

	async function updateStatus(status: Institution['status']): Promise<void> {
		setUpdatingStatus(true);
		setStatusError(undefined);
		try {
			onInstitutionUpdate(await updateInstitution(institution.id, { status }));
		} catch (requestError) {
			setStatusError(requestError instanceof Error ? requestError.message : 'Institution status could not be updated.');
		} finally {
			setUpdatingStatus(false);
		}
	}

	const editForm = isEditing && <InstitutionForm
		institution={institution}
		onCancel={() => setEditing(false)}
		onSubmit={async (input) => {
			onInstitutionUpdate(await updateInstitution(institution.id, input));
			setEditing(false);
		}}
		submitLabel="Save changes"
	/>;

	return (
		<>
			<div className="detail-heading institution-detail-heading education-record-heading">
				<div className="detail-mark"><Building2 aria-hidden="true" size={22}/></div>
				<div>
					<EducationBreadcrumb items={[]} current={institution.name}/>
					<h1 id="page-title">{institution.name}</h1>
				</div>
				<div className="institution-detail-actions">
					<span className={`status-badge status-${institution.status}`}>{institution.status}</span>
					{!isEditing && <>
						<Button aria-label="Edit institution" onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit</Button>
						<Button disabled={isUpdatingStatus} onClick={() => updateStatus(institution.status === 'active' ? 'inactive' : 'active')} size="sm" type="button" variant="outline"><Power size={14}/>{institution.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
					</>}
				</div>
			</div>
			{statusError && <div className="detail-error" role="alert"><AlertCircle size={17}/>{statusError}</div>}
			{editForm}
			{activeTab === 'courses' && creating && institution.status === 'active' && <CourseForm
				fixedInstitution={institution}
				onCancel={() => setCreating(false)}
				onSubmit={async (input) => {
					const course = await createCourse(input);
					setCreating(false);
					navigate('/courses/' + course.id, { state: fromHere });
				}}
				submitLabel="Create course"
			/>}
			{activeTab === 'sections' && creating && institution.status === 'active' && <SectionForm
				fixedInstitution={institution}
				onCancel={() => setCreating(false)}
				onSubmit={async (input) => {
					const section = await createSection(input);
					const courseId = section.courseList.length === 1 ? section.courseList[0]?.id : undefined;
					setCreating(false);
					navigate(sectionGamesPath(section.id, courseId), { state: fromHere });
				}}
				submitLabel="Create section"
			/>}
			<div aria-label={`${institution.name} views`} className="institution-detail-tabs" role="tablist">
				{institutionTabList.map(({ id, label }) => <button
					aria-controls="institution-detail-tabpanel"
					aria-selected={activeTab === id}
					id={`institution-tab-${id}`}
					key={id}
					onClick={() => selectTab(id)}
					onKeyDown={(event) => handleTabKeyDown(event, id)}
					role="tab"
					tabIndex={activeTab === id ? 0 : -1}
					type="button"
				>{label}</button>)}
			</div>
			<div aria-labelledby={`institution-tab-${activeTab}`} className="institution-detail-tabpanel education-tabpanel" id="institution-detail-tabpanel" role="tabpanel" tabIndex={0}>
				{activeTab === 'overview' && <div className="institution-profile-panel">
					<h2>Institution profile</h2>

					<dl className="detail-grid">
						<div><dt>Portal status</dt><dd>{institution.status}</dd></div>
						<div><dt>Slug</dt><dd>{institution.slug}</dd></div>
						<div><dt>Website</dt><dd>{institution.websiteUrl ? <a href={institution.websiteUrl} rel="noreferrer" target="_blank">{institution.websiteUrl}<ExternalLink size={13}/></a> : 'Not provided'}</dd></div>
						<div><dt>Summary</dt><dd>{institution.summary || 'No summary provided.'}</dd></div>
						<div><dt>Description</dt><dd>{institution.description || 'No description provided.'}</dd></div>
					</dl>
				</div>}
				{activeTab === 'sections' && <InstitutionRelatedList<Section>
					key="sections"
					filterPrefix="sections-"
					emptyIcon={<GraduationCap size={20}/>}
					getItemId={(section) => section.id}
					institutionId={institution.id}
					loadPage={loadInstitutionSections}
					createLabel={institution.status === 'active' ? 'Create section' : undefined}
					onCreate={() => setCreating(true)}
					searchPlaceholder="Search by section name or code"
					title="Sections"
					columns={[
						{ label: 'Section', sort: ['', 'name-desc'], cell: (section) => <Link className="education-record-link" state={fromHere} to={sectionGamesPath(section.id)}>{section.name}</Link> },
						{ label: 'Courses', cell: (section) => section.courseList.map((course) => course.name).join(', ') || 'No linked courses' },
						{ label: 'Status', cell: (section) => <span className={`status-badge status-${section.status}`}>{section.status}</span> },
						{
							label: 'Actions',
							cell: (section) => institution.status === 'active' && section.status === 'active' && <Link className="education-assign-link"
								aria-label={'Assign a game to ' + section.name} state={fromHere}
								to={sectionGamesPath(section.id, section.courseList.length === 1 ? section.courseList[0]?.id : undefined, true)}>
								<Plus aria-hidden="true" size={14}/> Assign a game
							</Link>,
						},
					]}
					sortable
				/>}
				{activeTab === 'courses' && <InstitutionRelatedList<Course>
					key="courses"
					filterPrefix="related-"
					emptyIcon={<GraduationCap size={20}/>}
					getItemId={(course) => course.id}
					institutionId={institution.id}
					loadPage={loadInstitutionCourses}
					createLabel={institution.status === 'active' ? 'Create course' : undefined}
					onCreate={() => setCreating(true)}
					searchPlaceholder="Search by course name or code"
					title="Courses"
					columns={[
						{ label: 'Course', sort: ['', 'name-desc'], cell: (course) => <Link className="education-record-link" state={fromHere} to={'/courses/' + course.id}>{course.name}</Link> },
						{ label: 'Code', sort: ['code-asc', 'code-desc'], cell: (course) => course.code },
						{ label: 'Type', cell: (course) => course.courseType === 'game-based' ? 'Game-based' : 'Standard' },
						{ label: 'Status', cell: (course) => <span className={`status-badge status-${course.status}`}>{course.status}</span> },
					]}
					sortable
				/>}
				{activeTab === 'instructors' && <InstitutionRelatedList<InstructorListItem>
					key="instructors"
					filterPrefix="instructors-"
					emptyIcon={<Users size={20}/>}
					getItemId={(instructor) => instructor.id}
					institutionId={institution.id}
					loadPage={loadInstitutionInstructors}
					createLabel={institution.status === 'active' ? 'Create instructor' : undefined}
					navigationState={fromHere}
					manageHref={`/instructors?institutionId=${encodeURIComponent(institution.id)}`}
					searchPlaceholder="Search instructors"
					title="Instructors"
					columns={[
						{ label: 'Instructor', cell: (instructor) => <Link className="education-record-link" state={fromHere} to={'/instructors/' + instructor.id}>{instructor.name}</Link> },
						{ label: 'Slug', cell: (instructor) => instructor.slug },
						{
							label: 'Account', cell: (instructor) => <span aria-label={instructor.hasAccount ? 'Portal account linked' : 'No portal account'}
								className={`instructor-account-status ${instructor.hasAccount ? 'is-linked' : ''}`}>
								{instructor.hasAccount ? <Check aria-hidden="true" size={13}/> : <Mail aria-hidden="true" size={13}/>}
								{instructor.hasAccount ? 'Linked' : 'No account'}
							</span>
						},
					]}
				/>}
				{activeTab === 'section-games' && <SectionGameListingList institutionScope={institution.id}/>}
			</div>
		</>
	);
}

function InstitutionRelatedList<TItem>({
	columns, createLabel, onCreate, sortable = false, navigationState, filterPrefix,
	emptyIcon, getItemId, institutionId, loadPage, manageHref, searchPlaceholder, title,
}: {
	columns: EducationColumn<TItem>[];
	createLabel?: string;
	onCreate?: () => void;
	sortable?: boolean;
	navigationState?: ReturnType<typeof useEducationNavigation>['fromHere'];
	filterPrefix: string;
	emptyIcon: ReactNode;
	getItemId: (item: TItem) => string;
	institutionId: string;
	loadPage: InstitutionRelatedPageLoader<TItem>;
	manageHref?: string;
	searchPlaceholder: string;
	title: string;
}) {
	const { search, setSearch, offset, setOffset, limit, setLimit, statusFilter, setStatusFilter, sort, setSort, clearFilters } = useEducationListFilters(filterPrefix);
	const sortOrder = sortable ? getAdminSort(sort, scopedCourseAndSectionSortOptions) : '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<InstitutionRelatedPage<TItem>>>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (isSearchPending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		loadPage(institutionId, debouncedSearch, offset, statusFilter, controller.signal, limit, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sortOrder });
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : `${title} could not be loaded.`);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [institutionId, loadPage, offset, limit, reloadKey, isSearchPending, statusFilter, title, debouncedSearch, sortOrder]);

	const tableTitle = title.toLowerCase();
	const headingId = `institution-related-${tableTitle}`;
	const loading = isLoading || isSearchPending;
	const total = result?.totalItemCount ?? 0;
	const hasFilters = Boolean(search || statusFilter);

	return (
		<section aria-labelledby={headingId} className="institution-related-panel">
			<div className="education-list-heading">
				<h2 id={headingId}>{title}</h2>
				<div className="institution-heading-actions">
					<Button aria-label={`Refresh ${tableTitle}`} disabled={loading} onClick={() => setReloadKey((current) => current + 1)}
						size="icon" type="button" variant="outline"><RefreshCw size={15}/></Button>
					{createLabel && onCreate && <Button size="sm" type="button" onClick={onCreate}><Plus size={14}/> {createLabel}</Button>}
					{createLabel && !onCreate && manageHref && <Link className={buttonVariants({ size: 'sm' })} state={navigationState}
						to={`${manageHref}&create=1`}><Plus size={14}/> {createLabel}</Link>}
				</div>
			</div>
			<div className="table-toolbar education-table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label={`Search ${tableTitle}`} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} type="search" value={search}/>
				</label>
				{sortable && <>
					<label className="status-filter">Status<select aria-label={`Filter ${tableTitle} by status`} onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
						<option value="">All statuses</option>
						{educationStatusOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
					</select></label>
					<AdminSortSelect options={scopedCourseAndSectionSortOptions} value={result?.sort ?? sortOrder} onChange={setSort}/>
				</>}
				{hasFilters && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
			</div>
			<AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? limit} requestedLimit={limit} total={total} onOffset={setOffset} onLimit={setLimit} loading={loading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame">
					<AdminListStatus loading={loading} rowCount={result?.itemList.length} label={tableTitle} error={error} onRetry={() => setReloadKey((current) => current + 1)}/>
					{!loading && !error && result?.itemList.length === 0 && <div className="empty-state">
						<div className="empty-mark">{emptyIcon}</div>
						<strong>{hasFilters ? `No matching ${tableTitle}` : `No ${tableTitle} yet`}</strong>
						{hasFilters && <p>Try another search or clear the filters.</p>}
					</div>}
					{result && result.itemList.length > 0 && <EducationTable label={title} columns={columns} records={result.itemList}
						getId={getItemId} sort={result.sort ?? ''} setSort={setSort}/>}
				</div>
			</AdminTablePagination>
		</section>
	);
}

function InstitutionForm({
	institution,
	onCancel,
	onSubmit,
	submitLabel,
}: {
	institution?: Institution;
	onCancel: () => void;
	onSubmit: (input: CreateInstitutionInput) => Promise<void>;
	submitLabel: string;
}) {
	const [name, setName] = useState(institution?.name ?? '');
	const [slug, setSlug] = useState(institution?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(institution));
	const [summary, setSummary] = useState(institution?.summary ?? '');
	const [description, setDescription] = useState(institution?.description ?? '');
	const [websiteUrl, setWebsiteUrl] = useState(institution?.websiteUrl ?? '');
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);
	const [dirty, setDirty] = useState(false);

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({
				description: description.trim() || undefined,
				name: name.trim(),
				slug: slug.trim(),
				summary: summary.trim() || undefined,
				websiteUrl: websiteUrl.trim() || undefined,
			});
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Institution could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<Modal title={institution ? 'Edit institution' : 'Create institution'} description={institution?.name}
			className="institution-editor-modal" closeLabel="Close institution editor" onClose={onCancel} busy={isSaving}
			discard={dirty ? { message: 'Discard your unsaved institution changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="institution-form" onChange={() => setDirty(true)} onSubmit={handleSubmit}>
				<div className="institution-form-fields">
					<label><FormFieldLabel>Name</FormFieldLabel><input autoComplete="organization" maxLength={160} onChange={(event) => {
						const value = event.target.value;
						setName(value);
						if (!slugEdited) {
							setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
						}
					}} required value={name}/></label>
					<label><FormFieldLabel>Slug</FormFieldLabel><input aria-label="Institution slug" maxLength={160} onChange={(event) => {
						setSlugEdited(true);
						setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
					}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
					<label>Website<input autoComplete="url" onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://example.edu" type="url" value={websiteUrl}/></label>
					<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
					<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
				</div>
				{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
					<Button disabled={isSaving} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : submitLabel}</Button>
				</div>
			</form>
		</Modal>
	);
}
