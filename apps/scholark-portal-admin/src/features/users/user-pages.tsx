import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ChevronLeft,
	ChevronRight,
	RefreshCw,
	Search,
	ShieldCheck,
	UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
	type AdminAccountUser,
	type AdminAccountUserListResponse,
	type AdminBillingAcquisition,
	getAdminAccountUser,
	getAdminAccountUserList,
	getAdminAcquisitionList,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

export function UserListPage() {
	const { params, update, offset } = useAdminFilters();
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const status = params.get('status') ?? '';
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminAccountUserListResponse>();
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
		getAdminAccountUserList(debouncedSearch, offset, status, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Users could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [offset, reloadKey, isSearchPending, status, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Platform</p>
					<h1 id="page-title">Users</h1>
					<p className="page-description">Review portal accounts and administrator access.</p>
				</div>
				<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline">
					<RefreshCw size={15}/> Refresh
				</Button>
			</div>
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search users" onChange={(event) => {
						update({ q: event.target.value, offset: '' }, true);
					}} placeholder="Search name or email" value={search}/>
				</label>
				<label className="status-filter"><span>Account</span><select aria-label="Filter users by account status" onChange={(event) => {
					update({ status: event.target.value, offset: '' });
				}} value={status}>
					<option value="">All statuses</option>
					<option value="active">Active</option>
					<option value="pending">Pending</option>
				</select></label>
			</div>
			<div className="table-frame">

				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey(reloadKey + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading users" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.userList.length === 0 && <div className="empty-state"><div className="empty-mark"><UserRound size={20}/></div><strong>No users found</strong><p>Try another name, email, or account status.</p></div>}
				{!isLoading && !error && result && result.userList.length > 0 && <div aria-label="Users" role="table"><div className="institution-table-header users-table-header" role="row"><span role="columnheader">User</span><span role="columnheader">Account</span><span role="columnheader">Access</span><span role="columnheader">Created</span></div><div className="institution-rows" role="rowgroup">{result.userList.map((user) => <UserRow key={user.id} user={user}/>)}</div></div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No users' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function UserRow({ user }: { user: AdminAccountUser }) {
	const { fromHere } = useAdminNavigation();
	const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Name not provided';
	const createdAt = user.createdAt ? dateFormat.format(new Date(user.createdAt)) : 'Unknown';
	return (
		<div className="institution-row users-row" role="row">
			<div className="institution-name-cell" role="cell">
				<div className="institution-row-mark"><UserRound size={16}/></div>
				<div><Link state={fromHere} to={`/users/${user.id}`}>{displayName}</Link><span>{user.email}</span></div>
			</div>
			<span role="cell" className={`status-badge status-${user.status === 'active' ? 'active' : 'pending'}`}>{user.status}</span>
			<span role="cell" className={`user-access${user.isAdmin ? ' is-admin' : ''}`}>{user.isAdmin && <ShieldCheck size={14}/>} {user.isAdmin ? 'Administrator' : 'Standard account'}</span>
			<span className="user-created-date" role="cell">{createdAt}</span>
		</div>
	);
}
export function UserDetailPage() {
	const { id = '' } = useParams();
	const { back, fromHere } = useAdminNavigation();
	const { params, update, offset } = useAdminFilters();
	const tab = params.get('tab') ?? 'overview';
	const gameQuery = params.get('q') ?? '';
	const gameId = tab === 'access' ? params.get('gameId') ?? undefined : undefined;
	const debouncedGameQuery = useDebouncedSearch(gameQuery);
	const [user, setUser] = useState<AdminAccountUser>();
	const [error, setError] = useState<string>();
	const [acquisitions, setAcquisitions] = useState<{ acquisitionList: AdminBillingAcquisition[]; totalItemCount: number }>();
	const [accessError, setAccessError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		setUser(undefined);
		setError(undefined);
		getAdminAccountUser(id, controller.signal).then((value) => {
			if (!controller.signal.aborted) setUser(value);
		}).catch((requestError: Error) => {
			if (!controller.signal.aborted) setError(requestError.message);
		});
		return () => controller.abort();
	}, [id]);

	useEffect(() => {
		const controller = new AbortController();
		setAcquisitions(undefined);
		setAccessError(undefined);
		if (tab === 'overview') return;
		getAdminAcquisitionList(tab === 'access' ? debouncedGameQuery : '', offset, '', controller.signal, { userId: id, gameId }).then((value) => {
			if (!controller.signal.aborted) setAcquisitions(value);
		}).catch((requestError: Error) => {
			if (!controller.signal.aborted) setAccessError(requestError.message);
		});
		return () => controller.abort();
	}, [debouncedGameQuery, gameId, id, offset, tab]);

	const name = user && [user.firstName, user.lastName].filter(Boolean).join(' ');
	return <section aria-labelledby="page-title" className="page-content">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/users'}><ChevronLeft size={15}/> {back ? 'Back' : 'Users'}</Link>
		{error && <div className="detail-error" role="alert">{error}</div>}
		{!user && !error && <p role="status">Loading account…</p>}
		{user && <>
			<div className="page-heading"><div><h1 id="page-title">{name || user.email}</h1>{name && <p>{user.email}</p>}</div><span className={`status-badge status-${user.status}`}>{user.status}</span></div>
			<div aria-label="User workspace" className="billing-tabs" role="group">
				{[['overview', 'Overview'], ['access', 'Game access'], ['activity', 'Activity']].map(([value, label]) => <button aria-pressed={tab === value} key={value} onClick={() => update({ tab: value, offset: '', q: '', gameId: '' })} type="button">{label}</button>)}
			</div>
			{tab === 'overview' ? <section className="detail-section">
				<h2>Account details</h2>
				<dl className="detail-grid"><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Portal role</dt><dd>{user.isAdmin ? 'Administrator' : 'Standard account'}</dd></div><div><dt>Created</dt><dd>{user.createdAt ? dateFormat.format(new Date(user.createdAt)) : 'Unknown'}</dd></div></dl>
			</section> : <section className="detail-section">
				<h2>{tab === 'access' ? 'Game licenses' : 'Acquisition activity'}</h2>
				{gameId && <Button onClick={() => update({ gameId: '', offset: '', q: '' })} size="sm" type="button" variant="outline">Show all games</Button>}
				{tab === 'access' && !gameId && <label className="search-field"><Search aria-hidden="true" size={16}/><input aria-label="Filter game access" onChange={(event) => update({ q: event.target.value, offset: '' }, true)} placeholder="Search by game" value={gameQuery}/></label>}
				{accessError && <p role="alert">{accessError}</p>}
				{!acquisitions && !accessError && <p role="status">Loading acquisitions…</p>}
				{acquisitions?.acquisitionList.length === 0 && <p>No matching acquisitions.</p>}
				{acquisitions && <ul className="related-record-list">{acquisitions.acquisitionList.map((item) => {
					const now = Date.now();
					const status = item.licenseEndAt && Date.parse(item.licenseEndAt) <= now ? 'Expired' : item.licenseStartAt && Date.parse(item.licenseStartAt) > now ? 'Scheduled' : item.licenseEndAt ? 'Active' : 'Unknown';
					return <li key={item.id}>
						<Link state={fromHere} to={`/billing/acquisitions/${item.id}`}>{item.gameTitle}</Link>
						<small>{item.mechanism.replaceAll('_', ' ')} · {tab === 'access' ? `${status}${item.licenseEndAt ? ` · Ends ${dateFormat.format(new Date(item.licenseEndAt))}` : ''}` : item.createdAt ? dateFormat.format(new Date(item.createdAt)) : 'Date unavailable'}</small>
					</li>;
				})}</ul>}
				{acquisitions && (offset > 0 || acquisitions.totalItemCount > pageSize) && <div className="table-pagination">
					<Button disabled={!offset} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="sm" type="button" variant="outline">Previous</Button>
					<Button disabled={offset + pageSize >= acquisitions.totalItemCount} onClick={() => update({ offset: String(offset + pageSize) })} size="sm" type="button" variant="outline">Next</Button>
				</div>}
			</section>}
		</>}
	</section>;
}
