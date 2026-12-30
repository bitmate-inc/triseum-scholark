import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	Gamepad2,
	History,
	RefreshCw,
	Search,
	ShieldCheck,
	UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
	Link,
	useLocation,
	useParams
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { AdminRecordPicker } from '../../components/admin-record-search';
import { directorySorting } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import {
	type AdminAccountUser,
	type AdminAccountUserListResponse,
	type AdminBillingAcquisition,
	getAdminAccountUser,
	getAdminAccountUserList,
	getAdminAcquisitionList,
} from '../../lib/admin-api';
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const acquisitionLabels: Record<AdminBillingAcquisition['mechanism'], string> = {
	user_paid: 'User paid',
	institution_funded: 'Institution funded',
	complimentary: 'Complimentary',
};

function getUserName(user: AdminAccountUser) {
	return [user.firstName, user.lastName].filter(Boolean).join(' ');
}

function UserDate({ value }: { value?: string }) {
	return value ? <time dateTime={value}>{dateFormat.format(new Date(value))}</time> : <span className="education-muted">Unknown</span>;
}

function UserStatus({ status }: { status: AdminAccountUser['status'] }) {
	return <span className={`status-badge status-${status}`}>{status === 'active' ? 'Active' : 'Pending'}</span>;
}

function UserRole({ isAdmin }: { isAdmin: boolean }) {
	return <span className={`user-access${isAdmin ? ' is-admin' : ''}`}>
		{isAdmin && <ShieldCheck aria-hidden="true" size={14}/>}
		{isAdmin ? 'Administrator' : 'Standard account'}
	</span>;
}

export function UserListPage() {
	const { params, update, offset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const limit = useAdminPageSize(params.get('limit'));
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const status = params.get('status') ?? '';
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<AdminAccountUserListResponse>>();
	const sorting = directorySorting(params, update, result?.sort, 'email-asc', 'name', 'status', 'created', 'email');
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		setLoading(true);
		setError(undefined);
		if (isSearchPending) return;

		const controller = new AbortController();
		void getAdminAccountUserList(debouncedSearch, offset, status, controller.signal, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Users could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [sorting.requested, offset, limit, reloadKey, isSearchPending, status, debouncedSearch]);

	const total = result?.totalItemCount ?? 0;
	return <section className="page-content user-admin-page" aria-labelledby="page-title">
		<AdminPageHeading title="Users" description="Review portal accounts, game access, and acquisition activity.">
			<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search users" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search name or email" type="search" value={search}/>
			</label>
			{sorting.select}
			<label className="status-filter">Account<select aria-label="Filter users by account status" onChange={(event) => update({ status: event.target.value, offset: '' })} value={status}>
				<option value="">All statuses</option><option value="active">Active</option><option value="pending">Pending</option>
			</select></label>
			{(search || status) && <Button onClick={() => update({ q: '', status: '', offset: '' })} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
			requestedLimit={limit} total={total} onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame user-admin-table">
				<AdminListStatus loading={isLoading} rowCount={result?.userList.length} label="users" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!isLoading && !error && result?.userList.length === 0 && <div className="empty-state"><div className="empty-mark"><UserRound aria-hidden="true" size={20}/></div>
					<strong>{search || status ? 'No matching users' : 'No users yet'}</strong>
				</div>}
				{result && result.userList.length > 0 && <EducationTable {...sorting.table} label="Users" records={result.userList} getId={(user) => user.id} columns={[
					{
						label: 'User', sort: ['name-asc', 'name-desc'], cell: (user) => {
							const name = getUserName(user);
							return <div className="user-table-identity">
								<span className="institution-row-mark"><UserRound aria-hidden="true" size={16}/></span>
								<div><Link className="education-record-link" state={fromHere} to={`/users/${user.id}`}>{name || user.email}</Link>
									{name && <small>{user.email}</small>}
								</div>
							</div>;
						},
					},
					{ label: 'Account', sort: ['status-asc', 'status-desc'], cell: (user) => <UserStatus status={user.status}/> },
					{ label: 'Portal role', cell: (user) => <UserRole isAdmin={user.isAdmin}/> },
					{ label: 'Created', sort: ['created-asc', 'created-desc'], cell: (user) => <UserDate value={user.createdAt}/> },
				]}/>}
			</div>
		</AdminTablePagination>
	</section>;
}

export function UserDetailPage() {
	const { id = '' } = useParams();
	return <UserAccountPage id={id} key={id}/>;
}

function UserAccountPage({ id }: { id: string }) {
	const { back } = useAdminNavigation();
	const [user, setUser] = useState<AdminAccountUser>();
	const [error, setError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setError(undefined);
		void getAdminAccountUser(id, controller.signal).then((value) => {
			if (!controller.signal.aborted) setUser(value);
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'The account could not be loaded.');
		});
		return () => controller.abort();
	}, [id, reload]);

	return <section aria-labelledby="page-title" className="page-content user-admin-page">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/users'}><ArrowLeft aria-hidden="true" size={15}/> {adminReturnLabel(back?.path, 'Back to users')}</Link>
		{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReload((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
		{!user && !error && <div className="detail-loading" role="status">Loading account…</div>}
		{user && <UserDetails user={user}/>}
	</section>;
}

const userTabs = [
	['overview', 'Overview'],
	['access', 'Game access'],
	['activity', 'Activity'],
] as const;

function UserDetails({ user }: { user: AdminAccountUser }) {
	const { search, state } = useLocation();
	const requestedTab = new URLSearchParams(search).get('tab');
	const tab = userTabs.find(([value]) => value === requestedTab)?.[0] ?? 'overview';
	const name = getUserName(user);

	return <>
		<header className="detail-heading user-profile-heading">
			<div className="detail-mark"><UserRound aria-hidden="true" size={22}/></div>
			<div><h1 id="page-title">{name || user.email}</h1>{name && <p className="page-description">{user.email}</p>}</div>
			<UserStatus status={user.status}/>
		</header>
		<nav aria-label="User workspace" className="game-workflow-tabs">
			{userTabs.map(([value, label]) => <Link aria-current={tab === value ? 'page' : undefined} key={value} state={state} to={`?tab=${value}`}>{label}</Link>)}
		</nav>
		{tab === 'overview' ? <section className="detail-section" aria-labelledby="user-account-title">
			<h2 id="user-account-title">Account details</h2>
			<dl className="detail-grid">
				<div><dt>Portal role</dt><dd><UserRole isAdmin={user.isAdmin}/></dd></div>
				<div><dt>Created</dt><dd><UserDate value={user.createdAt}/></dd></div>
			</dl>
		</section> : <UserAcquisitions key={tab} userId={user.id} view={tab}/>}
	</>;
}

function LicenseStatus({ acquisition }: { acquisition: AdminBillingAcquisition }) {
	const now = Date.now();
	const { licenseStartAt, licenseEndAt } = acquisition;
	const status = licenseEndAt && Date.parse(licenseEndAt) <= now ? 'expired'
		: licenseStartAt && Date.parse(licenseStartAt) > now ? 'scheduled'
			: licenseEndAt ? 'active' : 'unknown';
	return <span className={`user-license-status is-${status}`}>{status}</span>;
}

type UserAcquisitionPage = { acquisitionList: AdminBillingAcquisition[]; totalItemCount: number };

function UserAcquisitions({ userId, view }: { userId: string; view: 'access' | 'activity' }) {
	const { fromHere } = useAdminNavigation();
	const { params, update, offset } = useAdminFilters();
	const isAccess = view === 'access';
	const gameId = isAccess ? params.get('gameId') ?? '' : '';
	const query = params.get('q') ?? '';
	const mechanism = isAccess ? '' : params.get('mechanism') ?? '';
	const limit = useAdminPageSize(params.get('limit'));
	const debouncedQuery = useDebouncedSearch(query);
	const searchPending = query.trim() !== debouncedQuery;
	const [result, setResult] = useState<AdminListPage<UserAcquisitionPage>>();
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(true);
	const [reload, setReload] = useState(0);

	useEffect(() => {
		setLoading(true);
		setError(undefined);
		if (searchPending) return;

		const controller = new AbortController();
		void getAdminAcquisitionList(debouncedQuery, offset, mechanism, controller.signal, { userId, gameId }, limit)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit });
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Acquisitions could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [debouncedQuery, gameId, limit, mechanism, offset, reload, searchPending, userId]);

	const title = isAccess ? 'Game licenses' : 'Acquisition activity';
	const hasFilters = Boolean(query || gameId || mechanism);
	const records = result?.acquisitionList ?? [];
	const total = result?.totalItemCount ?? 0;
	const gameColumn = {
		label: 'Game', cell: (item: AdminBillingAcquisition) => <div className="admin-cell-stack">
			<Link className="education-record-link" state={fromHere} to={`/billing/acquisitions/${item.id}`}>{item.gameTitle}</Link>
			{item.publisherVersion && <small>Version {item.publisherVersion}</small>}
		</div>,
	};
	const methodColumn = { label: 'Acquisition method', cell: (item: AdminBillingAcquisition) => acquisitionLabels[item.mechanism] };

	return <section aria-labelledby="user-acquisition-title">
		<div className="education-list-heading"><h2 id="user-acquisition-title">{title}</h2></div>
		<div className="table-toolbar education-table-toolbar assignment-list-record-filters">
			<label className="search-field"><Search aria-hidden="true" size={16}/>
				<input aria-label={isAccess ? 'Filter game access' : 'Search acquisition activity'} onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search by game" type="search" value={query}/>
			</label>
			{isAccess ? <AdminRecordPicker clearable emptyLabel="All games" kind="games" label="Game" value={gameId}
				onChange={(record) => update({ gameId: record?.id ?? '', q: '', offset: '' })}/>
				: <label className="status-filter">Method<select aria-label="Filter acquisition method" value={mechanism} onChange={(event) => update({ mechanism: event.target.value, offset: '' })}>
					<option value="">All methods</option>
					{Object.entries(acquisitionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
				</select></label>}
			{hasFilters && <Button onClick={() => update({ q: '', gameId: '', mechanism: '', offset: '' })} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
			requestedLimit={limit} total={total} onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={loading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame user-admin-table">
				<AdminListStatus loading={loading} rowCount={result?.acquisitionList.length} label={isAccess ? 'game licenses' : 'acquisitions'} error={error} onRetry={() => setReload((key) => key + 1)}/>
				{!loading && !error && result && !records.length && <div className="empty-state"><div className="empty-mark">
					{isAccess ? <Gamepad2 aria-hidden="true" size={20}/> : <History aria-hidden="true" size={20}/>}
				</div><strong>{hasFilters ? (isAccess ? 'No matching game licenses' : 'No matching acquisitions') : isAccess ? 'No game licenses yet' : 'No acquisitions yet'}</strong></div>}
				{records.length > 0 && <EducationTable label={title} records={records} getId={(item) => item.id} columns={isAccess ? [
					gameColumn,
					{ label: 'License status', cell: (item) => <LicenseStatus acquisition={item}/> },
					{ label: 'Starts', cell: (item) => <UserDate value={item.licenseStartAt}/> },
					{ label: 'Ends', cell: (item) => <UserDate value={item.licenseEndAt}/> },
					{
						label: 'Access source', cell: (item) => <div className="admin-cell-stack">
							<span>{acquisitionLabels[item.mechanism]}</span>
							{item.sectionGameListingId && <Link state={fromHere} to={`/section-game-listings/${item.sectionGameListingId}`}>{item.sectionName || 'Section listing'}</Link>}
							{item.institutionName && <small>{item.institutionName}</small>}
						</div>
					},
					{ label: 'Launch', cell: (item) => item.launchBlocker ? <span className="support-urgency support-urgency-high">{item.launchBlocker}</span> : <span className="education-muted">—</span> },
				] : [
					gameColumn,
					methodColumn,
					{ label: 'Acquired', cell: (item) => <UserDate value={item.createdAt}/> },
				]}/>}
			</div>
		</AdminTablePagination>
	</section>;
}
