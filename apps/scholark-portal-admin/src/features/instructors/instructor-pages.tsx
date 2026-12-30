import { Button } from '@repo/ui/button';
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
	RefreshCw,
	Search,
	Users,
	X,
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
import { AdminRecordPicker } from '../../components/admin-record-search';
import { directorySorting } from '../../components/admin-sort-select';
import { AdminTablePagination } from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import {
	createInstructor,
	type CreateInstructorInput,
	getInstitution,
	getInstructor,
	getInstructorList,
	type InstructorInvitationDeliveryResult,
	type InstructorListResponse,
	type InstructorProfile,
	linkInstructorAccount,
	sendInstructorInvitation,
	updateInstructor,
} from '../../lib/admin-api';
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import type { AdminRecord } from '../../lib/admin-record-search';
import {
	useEducationCreate,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

export function InstructorListPage() {
	const { params, update } = useAdminFilters();
	const navigate = useNavigate();
	const { back, fromHere } = useEducationNavigation();
	const institutionId = params.get('institutionId') ?? '';
	const { search, setSearch, offset, setOffset, limit, setLimit } = useEducationListFilters();
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [isCreateOpen, setCreateOpen] = useEducationCreate();
	const [openedFromInstitution] = useState(Boolean(back && isCreateOpen));
	const [result, setResult] = useState<AdminListPage<InstructorListResponse>>();
	const sorting = directorySorting(params, update, result?.sort, 'name-asc', 'name', 'account');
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
		getInstructorList(debouncedSearch, offset, institutionId, controller.signal, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Instructors could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [sorting.requested, institutionId, offset, limit, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	return <section className="page-content education-page instructor-admin-page" aria-labelledby="page-title">
		{back && <Link className="back-link" state={back.state} to={back.path}><ArrowLeft aria-hidden="true" size={15}/> Back</Link>}
		<AdminPageHeading title="Instructors" description="Manage instructor memberships and portal access.">
			<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Add instructor</Button>
			<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div className="table-toolbar education-table-toolbar assignment-list-record-filters">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search instructors" onChange={(event) => setSearch(event.target.value)} placeholder="Search instructors" type="search" value={search}/>
			</label>
			{sorting.select}
			<AdminRecordPicker clearable emptyLabel="All institutions" kind="institutions" label="Institution" value={institutionId}
				onChange={(value) => update({ institutionId: value?.id ?? '', offset: '' })}/>
			{search && <Button onClick={() => setSearch('')} size="sm" type="button" variant="ghost">Clear search</Button>}
		</div>
		<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
			requestedLimit={limit} total={totalItemCount} onOffset={setOffset} onLimit={setLimit} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame">
				<AdminListStatus loading={isLoading} rowCount={result?.instructorList.length} label="instructors" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!isLoading && !error && result?.instructorList.length === 0 && <div className="empty-state"><div className="empty-mark"><Users aria-hidden="true" size={20}/></div>
					<strong>{search || institutionId ? 'No matching instructors' : 'No instructors yet'}</strong>
				</div>}
				{result && result.instructorList.length > 0 && <EducationTable {...sorting.table} label="Instructors" records={result.instructorList} getId={(item) => item.id} columns={[
					{
						label: 'Instructor', sort: ['name-asc', 'name-desc'], cell: (item) => <div className="instructor-table-identity">
							<span className="institution-row-mark"><Users aria-hidden="true" size={16}/></span>
							<Link className="education-record-link" state={fromHere} to={`/instructors/${item.id}`}>{item.name}</Link>
						</div>
					},
					{ label: 'Slug', cell: (item) => <span className="education-muted">{item.slug}</span> },
					{ label: 'Portal account', sort: ['account-asc', 'account-desc'], cell: (item) => <InstructorAccountStatus linked={item.hasAccount}/> },
				]}/>}
			</div>
		</AdminTablePagination>
		{isCreateOpen && <InstructorForm initialInstitutionId={institutionId || undefined}
			onCancel={() => openedFromInstitution && back ? navigate(back.path, { replace: true, state: back.state }) : setCreateOpen(false)}
			onSubmit={async (input) => {
				const instructor = await createInstructor(input);
				navigate(`/instructors/${instructor.id}`, { replace: true, state: openedFromInstitution && back ? { educationBack: back } : fromHere });
			}}
		/>}
	</section>;
}

function InstructorAccountStatus({ linked }: { linked: boolean }) {
	return <span className={`instructor-account-status${linked ? ' is-linked' : ''}`}>
		{linked ? <Check aria-hidden="true" size={14}/> : <Mail aria-hidden="true" size={14}/>}
		{linked ? 'Linked' : 'No account'}
	</span>;
}

export function InstructorDetailPage() {
	const { id = '' } = useParams();
	const { back } = useEducationNavigation();
	const [instructor, setInstructor] = useState<InstructorProfile>();
	const [error, setError] = useState<string>();
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setInstructor(undefined);
		setError(undefined);
		getInstructor(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setInstructor(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Instructor details could not be loaded.');
			});

		return () => controller.abort();
	}, [id, reloadKey]);

	return (
		<section className="page-content education-page instructor-admin-page" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state} to={back?.path ?? '/instructors'}><ArrowLeft aria-hidden="true" size={15}/> {adminReturnLabel(back?.path, 'Back to instructors')}</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
			{!error && !instructor && <div className="detail-loading" role="status">Loading instructor...</div>}
			{instructor && <InstructorDetails instructor={instructor}/>}
		</section>
	);
}

const instructorTabs = [
	['overview', 'Overview'],
	['institutions', 'Institutions'],
	['sections', 'Sections'],
	['account', 'Portal account'],
] as const;

function InstructorDetails({ instructor }: { instructor: InstructorProfile }) {
	const [isEditing, setEditing] = useState(false);
	const [currentInstructor, setCurrentInstructor] = useState(instructor);
	const { search, state } = useLocation();
	const requestedTab = new URLSearchParams(search).get('tab');
	const tab = instructorTabs.find(([value]) => value === requestedTab)?.[0] ?? 'overview';

	return <>
		<header className="detail-heading education-record-heading">
			<div className="detail-mark"><Users aria-hidden="true" size={22}/></div>
			<div><h1 id="page-title">{currentInstructor.name}</h1><p className="page-description">{currentInstructor.slug}</p></div>
			<Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil aria-hidden="true" size={14}/> Edit instructor</Button>
		</header>
		<nav aria-label="Instructor workspace" className="institution-detail-tabs">
			{instructorTabs.map(([value, label]) => <Link aria-current={tab === value ? 'page' : undefined} key={value} state={state} to={`?tab=${value}`}>{label}</Link>)}
		</nav>
		<div className="education-tabpanel">
			{tab === 'overview' && <div className="game-overview-metrics instructor-overview">
				<Link state={state} to="?tab=institutions"><span><Building2 aria-hidden="true" size={17}/> Institutions</span><strong>{currentInstructor.institutionList.length.toLocaleString()}</strong></Link>
				<Link state={state} to="?tab=sections"><span><GraduationCap aria-hidden="true" size={17}/> Sections</span><strong>{currentInstructor.sectionList.length.toLocaleString()}</strong></Link>
				<Link state={state} to="?tab=account"><span><Mail aria-hidden="true" size={17}/> Portal account</span>
					<strong className="instructor-overview-account">{currentInstructor.accountUser ? 'Linked' : 'No account'}</strong>
					{currentInstructor.accountUser && <small>{currentInstructor.accountUser.email}</small>}
				</Link>
			</div>}
			{(tab === 'institutions' || tab === 'sections') && <InstructorMemberships instructor={currentInstructor} tab={tab} onEdit={() => setEditing(true)}/>}
			<div hidden={tab !== 'account'}><InstructorPortalAccount instructor={currentInstructor} onSaved={setCurrentInstructor}/></div>
		</div>
		{isEditing && <InstructorForm instructor={currentInstructor} onCancel={() => setEditing(false)} onSubmit={async (input) => {
			setCurrentInstructor(await updateInstructor(currentInstructor.id, input));
			setEditing(false);
		}}/>}
	</>;
}

function InstructorMemberships({ instructor, tab, onEdit }: {
	instructor: InstructorProfile;
	tab: 'institutions' | 'sections';
	onEdit: () => void;
}) {
	const { fromHere } = useEducationNavigation();
	const { params, update } = useAdminFilters();
	const search = params.get('q') ?? '';
	const query = search.trim().toLowerCase();
	const isSections = tab === 'sections';
	const title = isSections ? 'Sections' : 'Institutions';
	const total = isSections ? instructor.sectionList.length : instructor.institutionList.length;
	const sections = isSections ? instructor.sectionList.filter(({ name, code, institution }) =>
		[name, code, institution.name].some((value) => value.toLowerCase().includes(query))) : [];
	const institutions = isSections ? [] : instructor.institutionList.filter(({ name, slug }) =>
		[name, slug].some((value) => value.toLowerCase().includes(query)));
	return <section aria-labelledby="instructor-membership-title">
		<div className="education-list-heading">
			<h2 id="instructor-membership-title">{title}</h2>
			<Button onClick={onEdit} size="sm" type="button" variant="outline"><Pencil aria-hidden="true" size={14}/> Edit memberships</Button>
		</div>
		{(total > 5 || search) && <div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={16}/>
				<input aria-label={`Search ${tab}`} onChange={(event) => update({ q: event.target.value }, true)}
					placeholder={`Search ${tab}`} type="search" value={search}/>
			</label>
		</div>}
		<div className="table-frame">
			{sections.length > 0 && <EducationTable label="Instructor sections" records={sections} getId={(section) => section.id} columns={[
				{ label: 'Section', cell: (section) => <Link className="education-record-link" state={fromHere} to={`/sections/${section.id}`}>{section.name}</Link> },
				{ label: 'Code', cell: (section) => section.code },
				{ label: 'Institution', cell: (section) => <Link className="education-record-link" state={fromHere} to={`/institutions/${section.institution.id}`}>{section.institution.name}</Link> },
			]}/>}
			{institutions.length > 0 && <EducationTable label="Instructor institutions" records={institutions} getId={(institution) => institution.id} columns={[
				{ label: 'Institution', cell: (institution) => <Link className="education-record-link" state={fromHere} to={`/institutions/${institution.id}`}>{institution.name}</Link> },
				{ label: 'Slug', cell: (institution) => <span className="education-muted">{institution.slug}</span> },
			]}/>}
			{!sections.length && !institutions.length && <div className="empty-state"><div className="empty-mark">
				{isSections ? <GraduationCap aria-hidden="true" size={20}/> : <Building2 aria-hidden="true" size={20}/>}
			</div><strong>{search ? `No matching ${tab}` : `No ${isSections ? 'section' : 'institution'} memberships`}</strong></div>}
		</div>
	</section>;
}

function InstructorPortalAccount({ instructor, onSaved }: { instructor: InstructorProfile; onSaved: (profile: InstructorProfile) => void }) {
	const { fromHere } = useAdminNavigation();
	const [action, setAction] = useState<'invite' | 'link'>();
	const [email, setEmail] = useState('');
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);
	const [delivery, setDelivery] = useState<InstructorInvitationDeliveryResult>();
	const emailRef = useRef<HTMLInputElement>(null);
	const user = instructor.accountUser;
	const title = action === 'invite' ? 'Send invitation' : 'Link existing account';

	useEffect(() => {
		if (action) emailRef.current?.focus();
	}, [action]);

	function open(next: 'invite' | 'link') {
		setEmail('');
		setError(undefined);
		setAction(next);
	}

	async function save(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!action || isSaving) return;
		setSaving(true);
		setError(undefined);
		try {
			if (action === 'invite') {
				setDelivery(await sendInstructorInvitation(instructor.id, email.trim()));
			} else {
				onSaved(await linkInstructorAccount(instructor.id, email.trim()));
				setDelivery(undefined);
			}
			setAction(undefined);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'The account request failed.');
		} finally {
			setSaving(false);
		}
	}

	return <section aria-labelledby="instructor-account-title">
		<div className="education-list-heading">
			<h2 id="instructor-account-title">Portal account</h2>
			{!user && <div className="institution-heading-actions">
				<Button onClick={() => open('link')} size="sm" type="button" variant="outline"><Users aria-hidden="true" size={14}/> Link existing account</Button>
				<Button onClick={() => open('invite')} size="sm" type="button"><Mail aria-hidden="true" size={14}/> Send invitation</Button>
			</div>}
		</div>
		{delivery && <div className="instructor-invitation-notice" role="status">
			<span>{delivery.message}</span>
			{delivery.invitationUrl && <a className="education-secondary-link" href={delivery.invitationUrl} rel="noreferrer" target="_blank">Open local invitation <ExternalLink aria-hidden="true" size={13}/></a>}
		</div>}
		<div className="table-frame">
			{user ? <EducationTable label="Linked instructor account" records={[user]} getId={(account) => account.id} columns={[
				{ label: 'Email', cell: (account) => <Link className="education-record-link" state={fromHere} to={`/users/${account.id}`}>{account.email}</Link> },
				{ label: 'Account name', cell: (account) => [account.firstName, account.lastName].filter(Boolean).join(' ') || <span className="education-muted">Not provided</span> },
			]}/> : <div className="empty-state"><div className="empty-mark"><Mail aria-hidden="true" size={20}/></div><strong>No linked account</strong></div>}
		</div>
		{action && <Modal title={title} description={instructor.name} className="instructor-editor-modal" closeLabel="Close account editor"
			busy={isSaving} onClose={() => setAction(undefined)}
			discard={email ? { message: 'Discard your email address?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
			{(requestClose) => <form className="institution-form" onSubmit={(event) => void save(event)}>
				<fieldset disabled={isSaving} className="institution-form-fields">
					<label className="institution-form-description"><FormFieldLabel>Instructor email</FormFieldLabel><input aria-describedby="instructor-account-help" autoComplete="email" ref={emailRef}
						required type="email" value={email} onChange={(event) => setEmail(event.target.value)}/></label>
				</fieldset>
				<p id="instructor-account-help" className="instructor-field-help">{action === 'invite'
					? 'Send a sign-up link that connects the recipient to this instructor record.'
					: 'Use an existing ScholArk account with a confirmed email address.'}</p>
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={() => requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button disabled={isSaving} size="sm" type="submit">{isSaving ? (action === 'invite' ? 'Sending…' : 'Linking…') : title}</Button>
				</div>
			</form>}
		</Modal>}
	</section>;
}

type Membership = Pick<AdminRecord, 'id' | 'label' | 'detail'>;

function InstructorMembershipPicker({ kind, records, onChange }: {
	kind: 'institutions' | 'sections';
	records: Membership[];
	onChange: (records: Membership[]) => void;
}) {
	const isSections = kind === 'sections';
	const singular = isSections ? 'section' : 'institution';

	return <section className="instructor-membership-picker" aria-label={isSections ? 'Sections' : 'Institutions'}>
		<h3>{isSections ? 'Sections' : 'Institutions'} <small>{records.length}</small></h3>
		{records.length ? <ul>
			{records.map((record) => <li key={record.id}>
				<div><strong>{record.label}</strong>{record.detail && <small>{record.detail}</small>}</div>
				<Button aria-label={`Remove ${record.label}${record.detail ? `, ${record.detail}` : ''}`} onClick={() => onChange(records.filter((item) => item.id !== record.id))}
					size="icon" type="button" variant="ghost"><X aria-hidden="true" size={15}/></Button>
			</li>)}
		</ul> : <p>No {kind} selected.</p>}
		<AdminRecordPicker kind={kind} label={`Add ${singular}`} emptyLabel={isSections ? 'Find a section' : 'Find an institution'} value=""
			onChange={(record) => {
				if (record && !records.some(({ id }) => id === record.id)) onChange([...records, record]);
			}}/>
	</section>;
}

function InstructorForm({
	instructor,
	initialInstitutionId,
	onCancel,
	onSubmit,
}: {
	instructor?: InstructorProfile;
	initialInstitutionId?: string;
	onCancel: () => void;
	onSubmit: (input: CreateInstructorInput) => Promise<void>;
}) {
	const [institutions, setInstitutions] = useState<Membership[]>(() => instructor?.institutionList.map(({ id, name, slug }) => ({ id, label: name, detail: slug }))
		?? (initialInstitutionId ? [{ id: initialInstitutionId, label: 'Selected institution', detail: '' }] : []));
	const [sections, setSections] = useState<Membership[]>(() => instructor?.sectionList.map(({ id, name, code, institution }) =>
		({ id, label: name, detail: `${institution.name} · ${code}` })) ?? []);
	const [name, setName] = useState(instructor?.name ?? '');
	const [slug, setSlug] = useState(instructor?.slug ?? '');
	const [slugEdited, setSlugEdited] = useState(Boolean(instructor));
	const [dirty, setDirty] = useState(false);
	const [error, setError] = useState<string>();
	const [isSaving, setSaving] = useState(false);

	useEffect(() => {
		if (!initialInstitutionId) return;
		const controller = new AbortController();
		void getInstitution(initialInstitutionId, controller.signal).then(({ id, name, slug }) => {
			if (!controller.signal.aborted) {
				setInstitutions((current) => current.map((record) => record.id === id ? { id, label: name, detail: slug } : record));
			}
		}).catch(() => undefined);
		return () => controller.abort();
	}, [initialInstitutionId]);

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		if (isSaving) return;
		setError(undefined);
		setSaving(true);
		try {
			await onSubmit({
				sectionIdList: sections.map(({ id }) => id),
				institutionIdList: institutions.map(({ id }) => id),
				name: name.trim(),
				slug: slug.trim(),
			});
		} catch (requestError) {
			setError(requestError instanceof Error ? requestError.message : 'Instructor could not be saved.');
		} finally {
			setSaving(false);
		}
	}

	return <Modal title={instructor ? 'Edit instructor' : 'Add instructor'} description={instructor?.name} className="instructor-editor-modal instructor-profile-editor"
		closeLabel="Close instructor editor" busy={isSaving} onClose={onCancel}
		discard={dirty ? { message: 'Discard your unsaved instructor changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
		<form className="institution-form" onSubmit={(event) => void handleSubmit(event)}>
			<fieldset disabled={isSaving} className="institution-form-fields">
				<label><FormFieldLabel>Name</FormFieldLabel><input autoComplete="off" maxLength={160} onChange={(event) => {
					const value = event.target.value;
					setName(value);
					setDirty(true);
					if (!slugEdited) setSlug(value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
				}} required value={name}/></label>
				<label><FormFieldLabel>Slug</FormFieldLabel><input aria-label="Instructor slug" maxLength={160} onChange={(event) => {
					setSlugEdited(true);
					setDirty(true);
					setSlug(event.target.value.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''));
				}} pattern="[a-z0-9]+(-[a-z0-9]+)*" required value={slug}/></label>
				<InstructorMembershipPicker kind="institutions" records={institutions} onChange={(value) => { setInstitutions(value); setDirty(true); }}/>
				<InstructorMembershipPicker kind="sections" records={sections} onChange={(value) => { setSections(value); setDirty(true); }}/>
			</fieldset>
			<footer className="admin-editor-footer">
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button disabled={isSaving} size="sm" type="submit"><Check aria-hidden="true" size={14}/>{isSaving ? 'Saving…' : instructor ? 'Save changes' : 'Create instructor'}</Button>
				</div>
			</footer>
		</form>
	</Modal>;
}
