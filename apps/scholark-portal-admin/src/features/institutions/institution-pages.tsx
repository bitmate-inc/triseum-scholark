import { Button, buttonVariants } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	BookOpen,
	Building2,
	Check,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Gamepad2,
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

import { AdminSortSelect } from '../../components/admin-sort-select';
import { AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationBreadcrumb } from '../../components/education-breadcrumb';
import {
	type Course,
	createCourse,
	createInstitution,
	type CreateInstitutionInput,
	getCourseList,
	getInstitution,
	getInstitutionList,
	getInstructorList,
	getSectionGameListingList,
	getSectionList,
	type Institution,
	type InstitutionListResponse,
	type InstructorListItem,
	type Section,
	type SectionGameListing,
	updateInstitution,
} from '../../lib/admin-api';
import {
	getAdminSort,
	institutionSortOptions,
	scopedCourseAndSectionSortOptions
} from '../../lib/admin-sort';
import {
	useEducationCreate,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { CourseForm } from '../courses/course-pages';

const pageSize = 10;

type InstitutionTab = 'overview' | 'sections' | 'courses' | 'instructors' | 'section-games';

const institutionTabList: { id: InstitutionTab; label: string }[] = [
	{ id: 'courses', label: 'Courses' },
	{ id: 'overview', label: 'Overview' },
	{ id: 'instructors', label: 'Instructors' },
	{ id: 'sections', label: 'Sections' },
	{ id: 'section-games', label: 'Section games' },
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
): Promise<InstitutionRelatedPage<Section>> {
	const result = await getSectionList(query, offset, status, institutionId, signal);
	return { itemList: result.sectionList, totalItemCount: result.totalItemCount };
}

async function loadInstitutionCourses(
	institutionId: string,
	query: string,
	offset: number,
	status: string,
	signal: AbortSignal,
	sort?: string,
): Promise<InstitutionRelatedPage<Course>> {
	const result = await getCourseList(query, offset, status, institutionId, signal, pageSize, sort);
	return { itemList: result.courseList, totalItemCount: result.totalItemCount };
}

async function loadInstitutionInstructors(
	institutionId: string,
	query: string,
	offset: number,
	_status: string,
	signal: AbortSignal,
): Promise<InstitutionRelatedPage<InstructorListItem>> {
	const result = await getInstructorList(query, offset, institutionId, signal);
	return { itemList: result.instructorList, totalItemCount: result.totalItemCount };
}

async function loadInstitutionSectionGames(
	institutionId: string,
	query: string,
	offset: number,
	_status: string,
	signal: AbortSignal,
): Promise<InstitutionRelatedPage<SectionGameListing>> {
	const result = await getSectionGameListingList(query, offset, institutionId, '', signal);
	return { itemList: result.sectionGameListingList, totalItemCount: result.totalItemCount };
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

export function InstitutionListPage() {
	const [params, setParams] = useSearchParams();
	const { fromHere } = useEducationNavigation();
	const navigate = useNavigate();
	const { search, setSearch, offset, setOffset, statusFilter, setStatusFilter, sort, setSort } = useEducationListFilters();
	const sortOrder = getAdminSort(sort, institutionSortOptions);
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [result, setResult] = useState<InstitutionListResponse>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (isSearchPending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getInstitutionList(debouncedSearch, offset, statusFilter, controller.signal, pageSize, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'Institutions could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [offset, reloadKey, isSearchPending, statusFilter, debouncedSearch, sortOrder]);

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

	function clearFilters() {
		const next = new URLSearchParams(params);
		for (const key of ['q', 'status', 'offset', 'selectedId']) next.delete(key);
		setParams(next);
	}

	return (
		<section className="page-content assignment-list-page" aria-labelledby="page-title">
			<div className="page-heading">
				<div><p className="eyebrow">Education</p><h1 id="page-title">Institutions</h1></div>
				<div className="institution-heading-actions">
					<Button aria-label="Refresh institutions" disabled={loading} onClick={() => setReloadKey((current) => current + 1)} size="icon" variant="outline"><RefreshCw size={15}/></Button>
					<Button onClick={() => setCreateOpen(true)} size="sm"><Plus size={14}/> Add institution</Button>
				</div>
			</div>
			{isCreateOpen && <Modal title="Create institution" className="institution-editor-modal" closeLabel="Close institution editor" onClose={() => setCreateOpen(false)}>
				<InstitutionForm
					onCancel={() => setCreateOpen(false)}
					onSubmit={async (input) => {
						const institution = await createInstitution(input);
						navigate('/institutions/' + institution.id, { state: fromHere });
					}}
					submitLabel="Create institution"
				/>
			</Modal>}
			<div className="assignment-list-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field"><Search aria-hidden="true" size={17}/>
						<input aria-label="Search institutions" onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or slug" type="search" value={search}/>
					</label>
					<label className="status-filter">Status<select aria-label="Filter institutions by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
						<option value="">All statuses</option>
						{educationStatusOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
					</select></label>
					<AdminSortSelect options={institutionSortOptions} value={sortOrder} onChange={setSort}/>
					{hasFilters && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
				</div>
			</div>
			{(total > 0 || offset > 0) && <AdminTablePagination offset={offset} limit={pageSize} total={total} onOffset={setOffset} loading={loading}/>}
			<div className="table-frame">
				{!loading && error && <div className="inline-error" role="alert">
					<AlertCircle aria-hidden="true" size={17}/><span>{error}</span>
					<Button onClick={() => setReloadKey((current) => current + 1)} size="sm" variant="outline">Try again</Button>
				</div>}
				{loading && <div aria-label="Loading institutions" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!loading && !error && result?.institutionList.length === 0 && <div className="empty-state">
					<div className="empty-mark"><Building2 aria-hidden="true" size={20}/></div>
					<strong>{hasFilters ? 'No matching institutions' : 'No institutions yet'}</strong>
					<p>{hasFilters ? 'Try another search or clear the filters.' : 'Add an institution to start organizing courses and sections.'}</p>
				</div>}
				{!loading && !error && result && result.institutionList.length > 0 && <ul aria-label="Institutions" className="institution-directory-rows">
					{result.institutionList.map((institution) => <li className="institution-directory-row" key={institution.id}>
						<Link className="institution-directory-select" state={fromHere} to={'/institutions/' + institution.id}>
							<span className="institution-row-mark"><Building2 aria-hidden="true" size={17}/></span>
							<span className="institution-directory-identity">
								<strong>{institution.name}</strong>
								<span className="institution-directory-meta">{institution.slug}</span>
							</span>
						</Link>
						<span className={'status-badge status-' + institution.status}>{institution.status}</span>
					</li>)}
				</ul>}
			</div>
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
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state} to={back?.path ?? '/institutions'}><ArrowLeft size={15}/> Institutions</Link>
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
	const visibleTabs = institutionTabList.filter(({ id }) =>
		id === activeTab || (id !== 'sections' && id !== 'section-games'));
	const [creatingCourse, setCreatingCourse] = useEducationCreate();
	const navigate = useNavigate();
	const [isEditing, setEditing] = useState(false);
	const [statusError, setStatusError] = useState<string>();
	const [isUpdatingStatus, setUpdatingStatus] = useState(false);

	function selectTab(tab: InstitutionTab): void {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			next.set('tab', tab);
			next.delete('related-q');
			next.delete('related-status');
			next.delete('related-offset');
			next.delete('related-sort');
			next.delete('create');
			return next;
		}, { state });
	}

	function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentTab: InstitutionTab): void {
		const currentIndex = visibleTabs.findIndex((tab) => tab.id === currentTab);
		let nextIndex: number;
		if (event.key === 'ArrowRight') {
			nextIndex = (currentIndex + 1) % visibleTabs.length;
		} else if (event.key === 'ArrowLeft') {
			nextIndex = (currentIndex - 1 + visibleTabs.length) % visibleTabs.length;
		} else if (event.key === 'Home') {
			nextIndex = 0;
		} else if (event.key === 'End') {
			nextIndex = visibleTabs.length - 1;
		} else {
			return;
		}

		event.preventDefault();
		const nextTab = visibleTabs[nextIndex];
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
			<div className={"detail-heading institution-detail-heading"}>
				<div className="detail-mark"><Building2 aria-hidden="true" size={22}/></div>
				<div>
					<EducationBreadcrumb items={[]} current={institution.name}/>
					<h1 id="page-title">{institution.name}</h1>
					<p className="page-description">{institution.slug}</p>
				</div>
				<div className="institution-detail-actions">
					<span className={`status-badge status-${institution.status}`}>{institution.status}</span>
					{!isEditing && <>
						<Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit</Button>
						<Button disabled={isUpdatingStatus} onClick={() => updateStatus(institution.status === 'active' ? 'inactive' : 'active')} size="sm" type="button" variant="outline"><Power size={14}/>{institution.status === 'active' ? 'Deactivate' : 'Activate'}</Button>
					</>}
				</div>
			</div>
			{statusError && <div className="detail-error" role="alert"><AlertCircle size={17}/>{statusError}</div>}
			{editForm}
			{activeTab === 'courses' && creatingCourse && institution.status === 'active' && <CourseForm
				fixedInstitution={institution}
				onCancel={() => setCreatingCourse(false)}
				onSubmit={async (input) => {
					const course = await createCourse(input);
					setCreatingCourse(false);
					navigate('/courses/' + course.id, { state: fromHere });
				}}
				submitLabel="Create course"
			/>}
			<div aria-label={`${institution.name} views`} className="institution-detail-tabs" role="tablist">
				{visibleTabs.map(({ id, label }) => <button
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
			<div aria-labelledby={`institution-tab-${activeTab}`} className="institution-detail-tabpanel" id="institution-detail-tabpanel" role="tabpanel" tabIndex={0}>
				{activeTab === 'overview' && <div className="institution-profile-panel">
					<h2>Institution profile</h2>
					<div className="education-setup-actions">
						<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="?tab=sections" state={state}><GraduationCap size={15}/> All sections</Link>
						<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="?tab=section-games" state={state}><Gamepad2 size={15}/> All game listings</Link>
					</div>
					<dl className="detail-grid">
						<div><dt>Portal status</dt><dd>{institution.status}</dd></div>
						<div><dt>Slug</dt><dd>{institution.slug}</dd></div>
						<div><dt>Website</dt><dd>{institution.websiteUrl ? <a href={institution.websiteUrl} rel="noreferrer" target="_blank">{institution.websiteUrl}<ExternalLink size={13}/></a> : 'Not provided'}</dd></div>
						<div><dt>Summary</dt><dd>{institution.summary || 'No summary provided.'}</dd></div>
						<div><dt>Description</dt><dd>{institution.description || 'No description provided.'}</dd></div>
					</dl>
				</div>}
				{activeTab === 'sections' && <InstitutionRelatedList<Section>
					emptyDescription="This institution has no sections matching the current filters."
					emptyIcon={<GraduationCap size={20}/>}
					emptyTitle="No sections found"
					getItemId={(section) => section.id}
					headerList={['Section', 'Courses', 'Status', '']}
					headerClassName="section-table-header"
					institutionId={institution.id}
					institutionName={institution.name}
					loadPage={loadInstitutionSections}
					createLabel={institution.status === 'active' ? 'Create section' : undefined}
					navigationState={fromHere}
					manageHref={`/sections?institutionId=${encodeURIComponent(institution.id)}`}
					searchLabel="Search sections"
					searchPlaceholder="Search sections"
					statusOptions={educationStatusOptions}
					title="Sections"
					renderItem={(section) => <div className="institution-row section-row">
						<div className="institution-name-cell"><div className="institution-row-mark"><GraduationCap size={17}/></div><div><Link state={fromHere} to={`/sections/${section.id}`}>{section.name}</Link><span>{section.code} · {section.language}</span></div></div>
						<span className="institution-slug">{section.courseList.map((course) => course.name).join(', ') || 'No linked courses'}</span>
						<span className={`status-badge status-${section.status}`}>{section.status}</span>
						<Link aria-label={`Open ${section.name}`} className="row-open" state={fromHere} to={`/sections/${section.id}`}><ExternalLink size={15}/></Link>
					</div>}
				/>}
				{activeTab === 'courses' && <InstitutionRelatedList<Course>
					emptyDescription="This institution has no courses matching the current filters."
					emptyIcon={<BookOpen size={20}/>}
					emptyTitle="No courses found"
					getItemId={(course) => course.id}
					headerList={['Course', 'Code', 'Status', '']}
					headerClassName="section-table-header"
					institutionId={institution.id}
					institutionName={institution.name}
					loadPage={loadInstitutionCourses}
					createLabel={institution.status === 'active' ? 'Create course' : undefined}
					onCreate={() => setCreatingCourse(true)}
					sortable
					navigationState={fromHere}
					searchLabel="Search courses"
					searchPlaceholder="Search courses"
					statusOptions={educationStatusOptions}
					title="Courses"
					renderItem={(course) => <div className="institution-row section-row">
						<div className="institution-name-cell"><div className="institution-row-mark"><BookOpen size={17}/></div><div><Link state={fromHere} to={`/courses/${course.id}`}>{course.name}</Link><span>{course.slug}</span></div></div>
						<span className="institution-slug">{course.code}</span>
						<span className={`status-badge status-${course.status}`}>{course.status}</span>
						<Link aria-label={`Open ${course.name}`} className="row-open" state={fromHere} to={`/courses/${course.id}`}><ExternalLink size={15}/></Link>
					</div>}
				/>}
				{activeTab === 'instructors' && <InstitutionRelatedList<InstructorListItem>
					emptyDescription="This institution has no instructors matching the current search."
					emptyIcon={<Users size={20}/>}
					emptyTitle="No instructors found"
					getItemId={(instructor) => instructor.id}
					headerList={['Instructor', 'Slug', 'Account', '']}
					headerClassName="section-table-header instructor-table-header"
					institutionId={institution.id}
					institutionName={institution.name}
					loadPage={loadInstitutionInstructors}
					createLabel={institution.status === 'active' ? 'Create instructor' : undefined}
					navigationState={fromHere}
					manageHref={`/instructors?institutionId=${encodeURIComponent(institution.id)}`}
					searchLabel="Search instructors"
					searchPlaceholder="Search instructors"
					title="Instructors"
					renderItem={(instructor) => <div className="institution-row section-row instructor-row">
						<div className="institution-name-cell"><div className="institution-row-mark"><Users size={17}/></div><div><Link state={fromHere} to={`/instructors/${instructor.id}`}>{instructor.name}</Link><span>{instructor.slug}</span></div></div>
						<span className="institution-slug">{instructor.slug}</span>
						<span aria-label={instructor.hasAccount ? 'Portal account linked' : 'No portal account'} className={`instructor-account-status ${instructor.hasAccount ? 'is-linked' : ''}`}>
							{instructor.hasAccount ? <Check aria-hidden="true" size={13}/> : <Mail aria-hidden="true" size={13}/>}{instructor.hasAccount ? 'Linked' : 'No account'}
						</span>
						<Link aria-label={`Open ${instructor.name}`} className="row-open" state={fromHere} to={`/instructors/${instructor.id}`}><ExternalLink size={15}/></Link>
					</div>}
				/>}
				{activeTab === 'section-games' && <InstitutionRelatedList<SectionGameListing>
					emptyDescription="This institution has no section game listings matching the current search."
					emptyIcon={<Gamepad2 size={20}/>}
					emptyTitle="No section games found"
					getItemId={(listing) => listing.id}
					headerList={['Game', 'Section', 'Access terms', 'Status', '']}
					headerClassName="section-game-listing-table-header"
					institutionId={institution.id}
					institutionName={institution.name}
					loadPage={loadInstitutionSectionGames}
					manageHref={`/section-game-listings?institutionId=${encodeURIComponent(institution.id)}`}
					searchLabel="Search section games"
					searchPlaceholder="Search games or sections"
					title="Section games"
					renderItem={(listing) => <div className="institution-row section-row section-game-listing-row">
						<div className="institution-name-cell"><div className="institution-row-mark"><Gamepad2 size={17}/></div><div><Link state={fromHere} to={`/section-game-listings/${listing.id}`}>{listing.gameTitle}</Link><span>{listing.publisher.name} · Version {listing.publisherVersion}{gameVersionSupportSuffix(listing)} · {listing.language}</span></div></div>
						<Link className="listing-section" to={`/sections/${listing.sectionId}`}>{listing.sectionName}</Link>
						<span className="institution-related-listing-terms">{listing.designatedPayor === 'institution' ? 'Institution pays' : 'Student pays'}<small>{formatLicenseTerms(listing)}</small></span>
						<span className={`listing-state state-${sectionGameListingState(listing)}`}>{sectionGameListingState(listing)}</span>
						<Link aria-label={`Open ${listing.gameTitle} listing`} className="row-open" state={fromHere} to={`/section-game-listings/${listing.id}`}><ExternalLink size={15}/></Link>
					</div>}
				/>}
			</div>
		</>
	);
}

function InstitutionRelatedList<TItem>({
	createLabel,
	onCreate,
	sortable = false,
	navigationState,
	emptyDescription,
	emptyIcon,
	emptyTitle,
	getItemId,
	headerList,
	headerClassName,
	institutionId,
	institutionName,
	loadPage,
	manageHref,
	searchLabel,
	searchPlaceholder,
	statusOptions,
	title,
	renderItem,
}: {
	createLabel?: string;
	onCreate?: () => void;
	sortable?: boolean;
	navigationState?: ReturnType<typeof useEducationNavigation>['fromHere'];
	emptyDescription: string;
	emptyIcon: ReactNode;
	emptyTitle: string;
	getItemId: (item: TItem) => string;
	headerList: string[];
	headerClassName: string;
	institutionId: string;
	institutionName: string;
	loadPage: InstitutionRelatedPageLoader<TItem>;
	manageHref?: string;
	searchLabel: string;
	searchPlaceholder: string;
	statusOptions?: { label: string; value: string }[];
	title: string;
	renderItem: (item: TItem) => ReactNode;
}) {
	const { search, setSearch, offset, setOffset, statusFilter, setStatusFilter, sort, setSort } = useEducationListFilters('related-');
	const sortOrder = sortable ? getAdminSort(sort, scopedCourseAndSectionSortOptions) : '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<InstitutionRelatedPage<TItem>>();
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
		loadPage(institutionId, debouncedSearch, offset, statusFilter, controller.signal, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : `${title} could not be loaded.`);
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					setLoading(false);
				}
			});

		return () => controller.abort();
	}, [institutionId, loadPage, offset, reloadKey, isSearchPending, statusFilter, title, debouncedSearch, sortOrder]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	return (
		<section aria-labelledby={`institution-related-${title.replaceAll(' ', '-')}`} className="institution-related-panel">
			<div className="institution-related-heading">
				<div><h3 id={`institution-related-${title.replaceAll(' ', '-')}`}>{title}</h3><p>Records for {institutionName}</p></div>
				<div className="institution-related-actions">
					{createLabel && onCreate && <Button size="sm" onClick={onCreate}><Plus size={14}/> {createLabel}</Button>}
					{createLabel && !onCreate && manageHref && <Link className={buttonVariants({ size: 'sm' })} state={navigationState} to={`${manageHref}&create=1`}><Plus size={14}/> {createLabel}</Link>}
					{manageHref && <Link className="related-section-link" state={navigationState} to={manageHref}><ExternalLink size={14}/> Open full list</Link>}
					<Button aria-label={`Refresh ${title.toLowerCase()}`} disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)} size="icon" variant="outline"><RefreshCw size={15}/></Button>
				</div>
			</div>
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label={searchLabel} onChange={(event) => {
						setSearch(event.target.value);
					}} placeholder={searchPlaceholder} type="search" value={search}/>
				</label>
				{statusOptions && <label className="status-filter">
					<span>Status</span>
					<select aria-label={`Filter ${title.toLowerCase()} by status`} onChange={(event) => {
						setStatusFilter(event.target.value);
					}} value={statusFilter}>
						<option value="">All statuses</option>
						{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
					</select>
				</label>}
				{sortable && <AdminSortSelect options={scopedCourseAndSectionSortOptions} value={sortOrder} onChange={setSort}/>}
			</div>
			<div className="table-frame">
				<div className={`institution-table-header ${headerClassName}`}>{headerList.map((header, index) => <span key={`${header}-${index}`}>{header}</span>)}</div>
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey((current) => current + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label={`Loading ${title.toLowerCase()}`} className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.itemList.length === 0 && <div className="empty-state"><div className="empty-mark">{emptyIcon}</div><strong>{emptyTitle}</strong><p>{emptyDescription}</p></div>}
				{!isLoading && !error && result && result.itemList.length > 0 && <div className="institution-rows">{result.itemList.map((item) => <InstitutionRelatedItem key={getItemId(item)}>{renderItem(item)}</InstitutionRelatedItem>)}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? `No ${title.toLowerCase()}` : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label={`Previous ${title.toLowerCase()} page`} disabled={offset === 0 || isLoading} onClick={() => setOffset(Math.max(0, offset - pageSize))} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label={`Next ${title.toLowerCase()} page`} disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => setOffset(offset + pageSize)} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function InstitutionRelatedItem({ children }: { children: ReactNode }) {
	return <>{children}</>;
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
		<form className="institution-form" onSubmit={handleSubmit}>
			<div className="institution-form-fields">
				<label>Name<input autoComplete="organization" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setName(value);
					if (!slugEdited) {
						setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
					}
				}} required value={name}/></label>
				<label>Slug<input aria-label="Institution slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				<label>Website<input autoComplete="url" onChange={(event) => setWebsiteUrl(event.target.value)} placeholder="https://example.edu" type="url" value={websiteUrl}/></label>
				<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
				<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
			</div>
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={isSaving} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : submitLabel}</Button>
			</div>
		</form>
	);
}
