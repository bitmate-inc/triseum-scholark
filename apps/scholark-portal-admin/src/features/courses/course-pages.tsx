import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	BookOpen,
	Check,
	ExternalLink,
	Pencil,
	Plus,
	Power,
	RefreshCw,
	Search,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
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
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { AdminSortSelect } from '../../components/admin-sort-select';
import { AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationBreadcrumb } from '../../components/education-breadcrumb';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	type Course,
	type CourseListResponse,
	createCourse,
	type CreateCourseInput,
	createSection,
	getAllInstitutions,
	getCourse,
	getCourseList,
	getSectionList,
	type Institution,
	type SectionListResponse,
	updateCourse,
} from '../../lib/admin-api';
import { adminReturnLabel } from '../../lib/admin-navigation';
import {
	courseAndSectionSortOptions,
	getAdminSort,
	scopedCourseAndSectionSortOptions
} from '../../lib/admin-sort';
import {
	sectionGamesPath,
	useEducationCreate,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { SectionForm } from '../sections/section-pages';


export function CourseListPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const { state: navigationState } = useLocation();
	const navigate = useNavigate();
	const { back, fromHere } = useEducationNavigation();
	const institutionId = searchParams.get('institutionId') ?? '';
	const { search, setSearch, offset, setOffset, limit, setLimit, statusFilter, setStatusFilter, sort, setSort } = useEducationListFilters();
	const sortOrder = getAdminSort(sort, courseAndSectionSortOptions);
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useEducationCreate();
	const [result, setResult] = useState<AdminListPage<CourseListResponse>>();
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
		getCourseList(debouncedSearch, offset, statusFilter, institutionId, controller.signal, limit, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sortOrder });
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Courses could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [institutionId, offset, limit, reloadKey, isSearchPending, statusFilter, debouncedSearch, sortOrder]);

	const totalItemCount = result?.totalItemCount ?? 0;

	const hasFilters = Boolean(search || statusFilter || institutionId);
	function clearFilters() {
		setSearchParams((current) => {
			const next = new URLSearchParams(current);
			for (const key of ['q', 'status', 'institutionId', 'offset']) next.delete(key);
			return next;
		}, { state: navigationState });
	}

	function closeCreate() {
		if (back && searchParams.get('create') === '1') navigate(back.path, { replace: true, state: back.state });
		else setCreateOpen(false);
	}

	return (
		<section className="page-content assignment-list-page" aria-labelledby="page-title">
			{back && <Link className="back-link" state={back.state} to={back.path}><ArrowLeft size={15}/> Back</Link>}
			<AdminPageHeading title="Courses">
				<Button aria-label="Refresh courses" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)} size="icon" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/></Button>
				<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add course</Button>
			</AdminPageHeading>
			{isCreateOpen && <CourseForm
				initialInstitutionId={institutionId || undefined}
				onCancel={closeCreate}
				onSubmit={async (input) => {
					const course = await createCourse(input);
					navigate('/courses/' + course.id, { replace: true, state: back ? { educationBack: back } : fromHere });
				}}
				submitLabel="Create course"
			/>}
			<div className="assignment-list-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field">
						<Search aria-hidden="true" size={17}/>
						<input aria-label="Search courses" onChange={(event) => setSearch(event.target.value)} placeholder="Search by course name or code" type="search" value={search}/>
					</label>
					<AdminSecondaryFilters count={[statusFilter, institutionId].filter(Boolean).length}>
						<label className="status-filter">Status<select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
							<option value="">All statuses</option>
							<option value="active">Active</option>
							<option value="inactive">Inactive</option>
						</select></label>
						<AdminSortSelect options={courseAndSectionSortOptions} value={result?.sort ?? sortOrder} onChange={setSort}/>
					</AdminSecondaryFilters>
					{hasFilters && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
				</div>
				{institutionId && <div className="assignment-list-scope"><Link to={'/institutions/' + institutionId}>Filtered institution <ExternalLink aria-hidden="true" size={13}/></Link></div>}
			</div>
			<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit} requestedLimit={limit}
				total={totalItemCount} onOffset={setOffset} onLimit={setLimit} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame course-list-frame">
					<AdminListStatus loading={isLoading} rowCount={result?.courseList.length} label="courses" error={error} onRetry={() => setReloadKey((current) => current + 1)}/>
					{!isLoading && !error && result?.courseList.length === 0 && <div className="empty-state">
						<div className="empty-mark"><BookOpen aria-hidden="true" size={20}/></div>
						<strong>{hasFilters ? 'No matching courses' : 'No courses yet'}</strong>
						<p>{hasFilters ? 'Try another search or clear the filters.' : 'Add a course to start organizing sections.'}</p>
					</div>}
					{result && result.courseList.length > 0 && <EducationTable label="Courses" records={result.courseList} getId={(course) => course.id}
						sort={result.sort ?? ''} setSort={setSort} columns={[
							{
								label: 'Course', sort: ['', 'name-desc'], cell: (course) => <div className="admin-cell-stack">
									<Link className="education-record-link" state={fromHere} to={`/courses/${course.id}`}>{course.name}</Link><small>{course.code}</small>
								</div>
							},
							{ label: 'Institution', cell: (course) => <Link state={fromHere} to={`/institutions/${course.institution.id}?tab=courses`}>{course.institution.name}</Link> },
							{ label: 'Type', cell: (course) => course.courseType === 'game-based' ? 'Game-based' : 'Standard' },
							{ label: 'Status', cell: (course) => <span className={`status-badge status-${course.status}`}>{course.status}</span> },
						]}/>}
				</div>
			</AdminTablePagination>
		</section>
	);
}

export function CourseDetailPage() {
	const { id = '' } = useParams();
	const { back } = useEducationNavigation();
	const [course, setCourse] = useState<Course>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		setCourse(undefined);
		setError(undefined);
		getCourse(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setCourse(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Course details could not be loaded.');
			});

		return () => controller.abort();
	}, [id]);

	return (
		<section className="page-content education-page" aria-labelledby="page-title">
			{(back || !course) && <Link className="back-link" state={back?.state} to={back?.path ?? '/institutions'}><ArrowLeft size={15}/> {adminReturnLabel(back?.path, 'Institutions')}</Link>}
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !course && <div className="detail-loading" role="status">Loading course...</div>}
			{course && <CourseDetails key={course.id} course={course} onCourseUpdate={setCourse}/>}
		</section>
	);
}

function CourseDetails({
	course,
	onCourseUpdate,
}: {
	course: Course;
	onCourseUpdate: (course: Course) => void;
}) {
	const [params] = useSearchParams();
	const { state } = useLocation();
	const showOverview = params.get('tab') === 'overview';
	const viewParams = new URLSearchParams(params);
	viewParams.delete('create');
	viewParams.delete('tab');
	const sectionsPath = '?' + viewParams;
	viewParams.set('tab', 'overview');
	const [isEditing, setEditing] = useState(false);
	const [statusError, setStatusError] = useState<string>();
	const [isUpdatingStatus, setUpdatingStatus] = useState(false);

	async function updateStatus(status: Course['status']): Promise<void> {
		setUpdatingStatus(true);
		setStatusError(undefined);
		try {
			onCourseUpdate(await updateCourse(course.id, { status }));
		} catch (requestError) {
			setStatusError(requestError instanceof Error ? requestError.message : 'Course status could not be updated.');
		} finally {
			setUpdatingStatus(false);
		}
	}

	return (
		<>
			<header className="detail-heading section-listing-detail-heading education-record-heading">
				<div className="detail-mark"><BookOpen aria-hidden="true" size={22}/></div>
				<div>
					<EducationBreadcrumb current={course.name} items={[{ label: course.institution.name, path: '/institutions/' + course.institution.id }]}/>
					<h1 id="page-title">{course.name} <span className="course-code-label">{course.code}</span></h1>
				</div>
				<div className="section-listing-detail-actions">
					<span className={'status-badge status-' + course.status}>{course.status}</span>
					<Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit course</Button>
					<Button disabled={isUpdatingStatus} onClick={() => updateStatus(course.status === 'active' ? 'inactive' : 'active')} size="sm" type="button" variant="ghost">
						<Power size={14}/>{course.status === 'active' ? 'Deactivate' : 'Activate'}
					</Button>
				</div>
			</header>
			{statusError && <div className="detail-error" role="alert"><AlertCircle size={17}/>{statusError}</div>}
			{isEditing && <CourseForm
				course={course}
				onCancel={() => setEditing(false)}
				onSubmit={async (input) => {
					onCourseUpdate(await updateCourse(course.id, input));
					setEditing(false);
				}}
				submitLabel="Save changes"
			/>}
			<nav aria-label="Course views" className="institution-detail-tabs">
				<Link aria-current={showOverview ? undefined : 'page'} state={state} to={sectionsPath}>Sections</Link>
				<Link aria-current={showOverview ? 'page' : undefined} state={state} to={'?' + viewParams}>Overview</Link>
			</nav>
			{showOverview ? <section className="detail-section section-listing-panel course-overview" aria-labelledby="course-profile-heading">
				<h2 id="course-profile-heading">Course profile</h2>
				{course.summary && <p className="course-summary">{course.summary}</p>}
				<dl className="section-listing-facts">
					<div><dt>Course type</dt><dd>{course.courseType === 'game-based' ? 'Game-based' : 'Standard'}</dd></div>
					<div><dt>Slug</dt><dd>{course.slug}</dd></div>
				</dl>
				{course.description && <div className="course-description">
					<h3>Description</h3>
					<p>{course.description}</p>
				</div>}
			</section> : <CourseSections course={course}/>}
		</>
	);
}

function CourseSections({ course }: { course: Course }) {
	const { fromHere } = useEducationNavigation();
	const navigate = useNavigate();
	const [creatingSection, setCreatingSection] = useEducationCreate();
	const { search, setSearch, offset, setOffset, limit, setLimit, statusFilter, setStatusFilter, sort, setSort, clearFilters } = useEducationListFilters('sections-');
	const sortOrder = getAdminSort(sort, scopedCourseAndSectionSortOptions);
	const debouncedSearch = useDebouncedSearch(search);
	const searchPending = search.trim() !== debouncedSearch;
	const [result, setResult] = useState<AdminListPage<SectionListResponse>>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);
	const [attempt, setAttempt] = useState(0);
	const institutionId = course.institution.id;

	useEffect(() => {
		if (searchPending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getSectionList(debouncedSearch, offset, statusFilter, institutionId, controller.signal, limit, course.id, sortOrder)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sortOrder });
			})
			.catch((requestError: unknown) => {
				if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'Linked sections could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [attempt, course.id, institutionId, offset, limit, debouncedSearch, searchPending, sortOrder, statusFilter]);

	const total = result?.totalItemCount ?? 0;
	const canCreate = course.status === 'active' && course.institution.status === 'active';
	const loading = searchPending || isLoading;
	return <section className="education-tabpanel" aria-labelledby="course-sections-title">
		<div className="education-list-heading">
			<h2 id="course-sections-title">Sections</h2>
			{canCreate && <Button onClick={() => setCreatingSection(true)} size="sm"><Plus size={15}/> Create section</Button>}
		</div>
		{canCreate && creatingSection && <SectionForm fixedCourse={course} onCancel={() => setCreatingSection(false)}
			onSubmit={async (input) => {
				const section = await createSection(input);
				setCreatingSection(false);
				navigate(sectionGamesPath(section.id, course.id), { state: fromHere });
			}}
			submitLabel="Create section"
		/>}
		<div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search linked sections" onChange={(event) => setSearch(event.target.value)} placeholder="Search by section name or code" type="search" value={search}/>
			</label>
			<label className="status-filter">Status<select aria-label="Filter linked sections by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
				<option value="">All statuses</option>
				<option value="active">Active</option>
				<option value="inactive">Inactive</option>
			</select></label>
			<AdminSortSelect options={scopedCourseAndSectionSortOptions} value={result?.sort ?? sortOrder} onChange={setSort}/>
			{(search || statusFilter) && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		<AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? limit} requestedLimit={limit} total={total} onOffset={setOffset} onLimit={setLimit} loading={loading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame">
				<AdminListStatus loading={loading} rowCount={result?.sectionList.length} label="linked sections" error={error} onRetry={() => setAttempt((current) => current + 1)}/>
				{!loading && !error && result?.sectionList.length === 0 && <div className="empty-state">
					<strong>{search || statusFilter ? 'No matching sections' : 'No sections linked to this course'}</strong>
					{canCreate && !search && !statusFilter && <p>Create a section to assign games for this course.</p>}
				</div>}
				{result && result.sectionList.length > 0 && <EducationTable label="Linked sections" records={result.sectionList}
					getId={(section) => section.id} sort={result.sort ?? ''} setSort={setSort}
					columns={[
						{ label: 'Section', sort: ['', 'name-desc'], cell: (section) => <Link className="education-record-link" state={fromHere} to={sectionGamesPath(section.id, course.id)}>{section.name}</Link> },
						{ label: 'Language', cell: (section) => section.language.toUpperCase() },
						{ label: 'Status', cell: (section) => <span className={'status-badge status-' + section.status}>{section.status}</span> },
						{
							label: 'Actions',
							cell: (section) => canCreate && section.status === 'active' && <Link className="education-assign-link"
								aria-label={'Assign a game to ' + section.name} state={fromHere} to={sectionGamesPath(section.id, course.id, true)}>
								<Plus aria-hidden="true" size={14}/> Assign a game
							</Link>,
						},
					]}
				/>}
			</div>
		</AdminTablePagination>
	</section>;
}

export function CourseForm({
	course,
	fixedInstitution,
	initialInstitutionId,
	onCancel,
	onSubmit,
	submitLabel,
}: {
	course?: Course;
	fixedInstitution?: Institution;
	initialInstitutionId?: string;
	onCancel: () => void;
	onSubmit: (input: CreateCourseInput) => Promise<void>;
	submitLabel: string;
}) {
	const [courseType, setCourseType] = useState<Course['courseType']>(course?.courseType ?? 'standard');
	const [institutions, setInstitutions] = useState<Institution[]>([]);
	const [isLoadingInstitutions, setLoadingInstitutions] = useState(!fixedInstitution);
	const [institutionId, setInstitutionId] = useState(fixedInstitution?.id ?? course?.institution.id ?? initialInstitutionId ?? '');
	const [name, setName] = useState(course?.name ?? '');
	const [code, setCode] = useState(course?.code ?? '');
	const [slug, setSlug] = useState(course?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(course));
	const [summary, setSummary] = useState(course?.summary ?? '');
	const [description, setDescription] = useState(course?.description ?? '');
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);
	const [dirty, setDirty] = useState(false);

	useEffect(() => {
		if (fixedInstitution) return;
		const controller = new AbortController();
		getAllInstitutions(controller.signal)
			.then((institutionList) => {
				if (controller.signal.aborted) return;
				setInstitutions(institutionList);
				setInstitutionId((current) => current || initialInstitutionId || institutionList.find((institution) => institution.status === 'active')?.id || '');
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Institutions could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingInstitutions(false);
			});

		return () => controller.abort();
	}, [fixedInstitution, initialInstitutionId]);

	const availableInstitutions = course?.status === 'inactive'
		? institutions
		: institutions.filter((institution) => institution.status === 'active' || institution.id === course?.institution.id);
	const currentInstitution = course?.institution;
	const showCurrentInstitution = currentInstitution && !availableInstitutions.some(({ id }) => id === currentInstitution.id);
	const submitHelp = isLoadingInstitutions ? 'Loading institutions…' : !institutionId && !error ? 'Select an institution to continue.' : undefined;

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({
				courseType,
				code: code.trim(),
				description: description.trim() || undefined,
				institutionId: fixedInstitution?.id ?? institutionId,
				name: name.trim(),
				slug: slug.trim(),
				summary: summary.trim() || undefined,
			});
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Course could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<Modal title={course ? 'Edit course' : 'Create course'} description={course?.name} className="course-editor-modal"
			closeLabel="Close course editor" onClose={onCancel} busy={isSaving}
			discard={dirty ? { message: 'Discard your unsaved course changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			<form className="institution-form" onChange={() => setDirty(true)} onSubmit={handleSubmit}>
				<div className="institution-form-fields">
					<label>Course type<select onChange={(event) => setCourseType(event.target.value === 'game-based' ? 'game-based' : 'standard')} value={courseType}>
						<option value="standard">Standard</option>
						<option value="game-based">Game-based</option>
					</select></label>
					<label><FormFieldLabel>Name</FormFieldLabel><input autoComplete="off" maxLength={160} onChange={(event) => {
						const value = event.target.value;
						setName(value);
						if (!slugEdited) {
							setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
						}
					}} required value={name}/></label>
					<label><FormFieldLabel>Course code</FormFieldLabel><input maxLength={100} onChange={(event) => setCode(event.target.value)} required value={code}/></label>
					<label><FormFieldLabel>Slug</FormFieldLabel><input aria-label="Course slug" maxLength={160} onChange={(event) => {
						setSlugEdited(true);
						setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
					}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
					{fixedInstitution ? <p>Institution <strong>{fixedInstitution.name}</strong></p> : <label><FormFieldLabel>Institution</FormFieldLabel><select disabled={isLoadingInstitutions} onChange={(event) => setInstitutionId(event.target.value)} required value={institutionId}>
						<option disabled value="">{isLoadingInstitutions ? 'Loading institutions…' : 'Select an institution'}</option>
						{showCurrentInstitution && <option value={currentInstitution.id}>{currentInstitution.name}</option>}
						{availableInstitutions.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}{institution.status === 'inactive' ? ' (inactive)' : ''}</option>)}
					</select></label>}
					<label>Summary<input maxLength={500} onChange={(event) => setSummary(event.target.value)} value={summary}/></label>
					<label className="institution-form-description">Description<textarea maxLength={10000} onChange={(event) => setDescription(event.target.value)} rows={3} value={description}/></label>
				</div>
				<footer className="admin-editor-footer">
					{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
					{submitHelp && <p className="admin-editor-help" id="course-submit-help" role="status">{submitHelp}</p>}
					<div className="institution-form-actions">
						<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
						<Button aria-describedby={submitHelp ? 'course-submit-help' : undefined} disabled={isSaving || isLoadingInstitutions || !institutionId} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving…' : submitLabel}</Button>
					</div>
				</footer>
			</form>
		</Modal>
	);
}
