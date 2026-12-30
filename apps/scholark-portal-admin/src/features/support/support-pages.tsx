import { Button, buttonVariants } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	CheckCircle2,
	ClipboardList,
	Flag,
	History,
	Inbox,
	KeyRound,
	LifeBuoy,
	LockKeyhole,
	MessageSquare,
	RefreshCw,
	Search,
	Send,
	SlidersHorizontal,
	UserRound,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState,
} from 'react';
import { Link, useParams } from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { directorySorting, type TableSort } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { type EducationColumn, EducationTable } from '../../components/education-table';
import {
	addAdminSupportTicketMessage,
	type AdminSupportCategory,
	type AdminSupportMessageVisibility,
	type AdminSupportStatus,
	type AdminSupportTicket,
	type AdminSupportTicketListResponse,
	type AdminSupportUrgency,
	getAdminAcquisitionList,
	getAdminSupportTicket,
	getAdminSupportTicketList,
	updateAdminSupportTicketStatus,
	updateAdminSupportTicketUrgency,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const categoryLabels: Record<AdminSupportCategory, string> = {
	general: 'General',
	game_technical_support: 'Game technical support',
	unlisted_institution: 'Unlisted institution',
	unlisted_section: 'Unlisted section',
	unlisted_game: 'Unlisted game',
};

const statusLabels: Record<AdminSupportStatus, string> = {
	open: 'Open',
	in_progress: 'In progress',
	resolved: 'Resolved',
};

const urgencyLabels: Record<AdminSupportUrgency, string> = {
	low: 'Low',
	normal: 'Normal',
	high: 'High',
};

const queues = [
	{ label: 'All tickets', icon: Inbox, queue: '', status: '' },
	{ label: 'Needs reply', icon: MessageSquare, queue: 'needs-reply', status: '' },
	{ label: 'Urgent', icon: Flag, queue: 'urgent', status: '' },
	{ label: 'Resolved', icon: CheckCircle2, queue: '', status: 'resolved' },
];

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function SupportDate({ value }: { value: string }) {
	return <time dateTime={value}>{dateFormat.format(new Date(value))}</time>;
}

function formatActivityValue(value: string) {
	const label = value.replaceAll('_', ' ');
	return label.charAt(0).toUpperCase() + label.slice(1);
}

function getErrorMessage(error: unknown, fallback: string): string {
	return error instanceof Error ? error.message : fallback;
}

export function SupportTicketListPage() {
	const [result, setResult] = useState<AdminListPage<AdminSupportTicketListResponse>>();
	const { params, update, offset } = useAdminFilters();
	const sorting = directorySorting(params, update, result?.sort, 'activity-desc', 'status', 'urgency', 'activity');
	const limit = useAdminPageSize(params.get('limit'));
	const category = params.get('category') ?? '';
	const queue = params.get('queue') ?? '';
	const isResolved = queue === 'resolved' || (!queue && params.get('status') === 'resolved');
	const queueFilter = queue === 'needs-reply' || queue === 'urgent' ? queue : '';
	const status = isResolved ? 'resolved' : queueFilter && params.get('status') === 'resolved' ? '' : params.get('status') ?? '';
	const urgency = queue === 'urgent' ? 'high' : params.get('urgency') ?? '';
	const searchText = params.get('q') ?? '';
	const query = useDebouncedSearch(searchText);
	const [reloadKey, setReloadKey] = useState(0);
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (searchText.trim() !== query) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminSupportTicketList({ category, limit, offset, q: query, queue: queueFilter, status, urgency }, controller.signal, sorting.requested)
			.then((result) => {
				if (controller.signal.aborted) return;
				setResult({ ...result, offset, limit, sort: sorting.requested });
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setError(getErrorMessage(requestError, 'Support requests could not be loaded.'));
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [sorting.requested, category, limit, offset, query, queueFilter, reloadKey, searchText, status, urgency]);

	const ticketList = result?.itemList ?? [];
	const hasFilters = Boolean(searchText || category || (!isResolved && status) || (queue !== 'urgent' && urgency));
	const [counts, setCounts] = useState<Record<string, number | null>>({});
	useEffect(() => {
		const controller = new AbortController();
		for (const { queue: key, status: queueStatus } of queues) {
			void getAdminSupportTicketList({ queue: key, status: queueStatus, limit: 1, offset: 0 }, controller.signal)
				.then(({ total }) => total, () => null)
				.then((total) => {
					if (!controller.signal.aborted) setCounts((current) => ({ ...current, [key]: total }));
				});
		}
		return () => controller.abort();
	}, [reloadKey]);

	const refresh = () => setReloadKey((key) => key + 1);
	const clearFilters = () => update({ category: '', q: '', status: isResolved && !queue ? 'resolved' : '', urgency: '', offset: '' });

	return (
		<section className="page-content support-inbox" aria-labelledby="page-title">
			<AdminPageHeading title="Support inbox" description="Find requests, reply to users, and track resolutions.">
				<Button onClick={refresh} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
			</AdminPageHeading>
			<div aria-label="Support queues" className="support-queues" role="group">
				{queues.map(({ label, icon: Icon, queue: queueValue, status: queueStatus }) => <button
					aria-pressed={queueStatus ? isResolved : !isResolved && queue === queueValue}
					key={label}
					onClick={() => update({ queue: queueStatus ? 'resolved' : queueValue, status: '', urgency: '', offset: '' })}
					type="button"><Icon aria-hidden="true" size={16}/>{label}
					<small className="queue-count" aria-label={counts[queueValue] === null ? 'Count unavailable' : undefined}>
						{counts[queueValue] === undefined ? '…' : counts[queueValue] ?? '—'}
					</small>
				</button>)}
			</div>
			<div className="table-toolbar education-table-toolbar support-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search by subject or requester" maxLength={200} onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
						placeholder="Search subject, requester, or ticket reference" type="search" value={searchText}/>
				</label>
				{sorting.select}
				<AdminSecondaryFilters count={[category, !isResolved && status, queue !== 'urgent' && urgency].filter(Boolean).length}>
					<label className="status-filter">Category
						<select onChange={(event) => update({ category: event.target.value, offset: '' })} value={category}>
							<option value="">All categories</option>
							{Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
						</select>
					</label>
					<label className="status-filter">Status
						<select onChange={(event) => update({ status: event.target.value, offset: '' })} value={status} disabled={isResolved}>
							<option value="">All statuses</option>
							{Object.entries(statusLabels).filter(([value]) => !queueFilter || value !== 'resolved').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
						</select>
					</label>
					<label className="status-filter">Urgency
						<select onChange={(event) => update({ urgency: event.target.value, offset: '' })} value={urgency} disabled={queue === 'urgent'}>
							<option value="">Any urgency</option>
							{Object.entries(urgencyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
						</select>
					</label>
				</AdminSecondaryFilters>
				{hasFilters && <Button onClick={clearFilters} size="sm" type="button" variant="ghost">Clear filters</Button>}
			</div>
			<AdminTablePagination
				offset={result?.offset ?? 0} limit={result?.limit ?? limit} requestedLimit={limit} total={result?.total ?? 0}
				onOffset={(next) => update({ offset: next ? String(next) : '' })}
				onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
				<div className="table-frame support-table-frame">
					<AdminListStatus loading={isLoading} label="support tickets" rowCount={result?.itemList.length} error={error} onRetry={refresh}/>
					{!isLoading && !error && !ticketList.length && <div className="empty-state">
						<div className="empty-mark"><LifeBuoy aria-hidden="true" size={20}/></div>
						<strong>{hasFilters ? 'No matching tickets' : result?.total ? 'No tickets on this page' : 'No support tickets yet'}</strong>
						<p>{hasFilters ? 'Try another search or clear the filters.' : 'Requests submitted through the portal appear here.'}</p>
					</div>}
					{ticketList.length > 0 && <SupportTicketTable sorting={sorting.table} tickets={ticketList}/>}
				</div>
			</AdminTablePagination>
		</section>
	);
}

function TicketStatus({ status }: { status: AdminSupportStatus }) {
	return <span className={`support-state support-state-${status}`}>{statusLabels[status]}</span>;
}

function TicketUrgency({ urgency }: { urgency: AdminSupportUrgency }) {
	return <span className={`support-urgency support-urgency-${urgency}`}>
		{urgency === 'high' && <Flag aria-hidden="true" size={12}/>}
		{urgencyLabels[urgency]}
	</span>;
}

function SupportTicketTable({ sorting, tickets }: { sorting: TableSort; tickets: AdminSupportTicket[] }) {
	const { fromHere } = useAdminNavigation();
	const columns: EducationColumn<AdminSupportTicket>[] = [
		{
			label: 'Subject',
			cell: ({ id, subject, category }) => <div className="support-table-cell">
				<Link className="education-record-link" state={fromHere} to={`/support/${id}`}>{subject}</Link>
				<small>{categoryLabels[category]}</small>
			</div>,
		},
		{
			label: 'Requester',
			cell: ({ requester: { name, email } }) => <div className="support-table-cell">
				<strong>{name || email}</strong>{name && name !== email && <small>{email}</small>}
			</div>,
		},
		{ label: 'Status', sort: ['status-asc', 'status-desc'], cell: ({ status }) => <TicketStatus status={status}/> },
		{ label: 'Urgency', sort: ['urgency-asc', 'urgency-desc'], cell: ({ urgency }) => <TicketUrgency urgency={urgency}/> },
		{ label: 'Last activity', sort: ['activity-asc', 'activity-desc'], cell: ({ lastActivityAt }) => <SupportDate value={lastActivityAt}/> },
	];
	return <EducationTable {...sorting} label="Support tickets" columns={columns} records={tickets} getId={(ticket) => ticket.id}/>;
}

export function SupportTicketDetailPage() {
	const { id = '' } = useParams();
	return <SupportTicketDetail key={id} id={id}/>;
}

function SupportTicketDetail({ id }: { id: string }) {
	const { back, fromHere } = useAdminNavigation();
	const [ticket, setTicket] = useState<AdminSupportTicket>();
	const [error, setError] = useState<string>();
	const [actionError, setActionError] = useState<{ scope: 'message' | 'settings'; message: string }>();
	const [actionFeedback, setActionFeedback] = useState<{ scope: 'message' | 'settings'; message: string }>();
	const [isLoading, setLoading] = useState(true);
	const [savingAction, setSavingAction] = useState<'message' | 'status' | 'urgency'>();
	const [visibility, setVisibility] = useState<AdminSupportMessageVisibility>('public');
	const [drafts, setDrafts] = useState<Record<AdminSupportMessageVisibility, string>>({ public: '', private_note: '' });
	const messageBody = drafts[visibility];
	const isPrivate = visibility === 'private_note';

	useEffect(() => {
		const controller = new AbortController();
		setTicket(undefined);
		setError(undefined);
		setLoading(true);
		getAdminSupportTicket(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setTicket(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setError(getErrorMessage(requestError, 'Support request could not be loaded.'));
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [id]);

	const requesterId = ticket?.requester.id;
	const gameId = ticket?.gameId;
	const [relatedAcquisitionId, setRelatedAcquisitionId] = useState<string>();
	useEffect(() => {
		setRelatedAcquisitionId(undefined);
		if (!requesterId || !gameId) return;
		const controller = new AbortController();
		void getAdminAcquisitionList('', 0, '', controller.signal, { userId: requesterId, gameId })
			.then(({ acquisitionList }) => {
				if (!controller.signal.aborted) setRelatedAcquisitionId(acquisitionList[0]?.id);
			})
			.catch(() => {
				// The account workspace remains available if this shortcut cannot load.
			});
		return () => controller.abort();
	}, [gameId, requesterId]);

	async function changeStatus(status: AdminSupportStatus) {
		if (!ticket || savingAction) return;
		setSavingAction('status');
		setActionError(undefined);
		setActionFeedback(undefined);
		try {
			setTicket(await updateAdminSupportTicketStatus(ticket.id, status));
			setActionFeedback({ scope: 'settings', message: 'Status updated.' });
		} catch (requestError: unknown) {
			setActionError({ scope: 'settings', message: getErrorMessage(requestError, 'The support status could not be updated.') });
		} finally {
			setSavingAction(undefined);
		}
	}

	async function changeUrgency(urgency: AdminSupportUrgency) {
		if (!ticket || savingAction) return;
		setSavingAction('urgency');
		setActionError(undefined);
		setActionFeedback(undefined);
		try {
			setTicket(await updateAdminSupportTicketUrgency(ticket.id, urgency));
			setActionFeedback({ scope: 'settings', message: 'Urgency updated.' });
		} catch (requestError: unknown) {
			setActionError({ scope: 'settings', message: getErrorMessage(requestError, 'The support urgency could not be updated.') });
		} finally {
			setSavingAction(undefined);
		}
	}

	async function submitMessage(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!ticket || savingAction || !messageBody.trim()) return;
		setSavingAction('message');
		setActionError(undefined);
		setActionFeedback(undefined);
		try {
			setTicket(await addAdminSupportTicketMessage(ticket.id, messageBody.trim(), visibility));
			setDrafts((previous) => ({ ...previous, [visibility]: '' }));
			setActionFeedback({ scope: 'message', message: isPrivate ? 'Private note added.' : 'Reply sent.' });
		} catch (requestError: unknown) {
			setActionError({ scope: 'message', message: getErrorMessage(requestError, isPrivate ? 'The private note could not be added.' : 'The reply could not be sent.') });
		} finally {
			setSavingAction(undefined);
		}
	}

	const accessParams = new URLSearchParams({ tab: 'access' });
	if (ticket?.gameId) accessParams.set('gameId', ticket.gameId);
	else if (ticket?.gameTitle) accessParams.set('q', ticket.gameTitle);
	const context = ticket ? [
		['Institution', ticket.institutionName],
		['Course', ticket.courseName],
		['Section', ticket.requestedSectionName],
		['Instructor', ticket.instructorName],
		['Game', ticket.gameTitle],
		['Game version', ticket.gameVersion ? ticket.gameVersion + gameVersionSupportSuffix(ticket) : undefined],
	].filter(([, value]) => Boolean(value)) : [];
	const messages = ticket?.messageList ?? [];
	const events = ticket?.eventList ?? [];

	return (
		<section className="page-content support-detail" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state} to={back?.path ?? '/support'}><ArrowLeft aria-hidden="true" size={15}/> Support inbox</Link>
			{!ticket && <h1 id="page-title" className="sr-only">Support ticket</h1>}
			{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/>{error}</div>}
			{isLoading && <div className="detail-loading" role="status">Loading support ticket…</div>}
			{ticket && <>
				<header className="support-ticket-header">
					<div className="detail-mark"><LifeBuoy aria-hidden="true" size={22}/></div>
					<div className="support-ticket-title">
						<p className="support-ticket-reference">{categoryLabels[ticket.category]} <span aria-hidden="true">·</span> <span title={ticket.id}>Ticket {ticket.id.slice(0, 8)}</span></p>
						<h1 id="page-title">{ticket.subject}</h1>
					</div>
					<div className="support-ticket-badges">
						<TicketStatus status={ticket.status}/>
						{ticket.urgency === 'high' && <span className="support-urgency support-urgency-high"><Flag aria-hidden="true" size={12}/> High urgency</span>}
					</div>
				</header>
				<div className="support-ticket-layout">
					<section aria-labelledby="support-conversation-title" className="detail-section support-thread-section">
						<h2 id="support-conversation-title"><MessageSquare aria-hidden="true" size={17}/> Conversation</h2>
						{messages.length ? <ol className="support-thread">
							{messages.map((message) => <li className={message.visibility === 'private_note' ? 'support-message support-message-private' : 'support-message'} key={message.id}>
								<div className="support-message-heading">
									<strong>{message.authorName}</strong>
									<span className="support-message-audience">{message.visibility === 'private_note'
										? <><LockKeyhole aria-hidden="true" size={12}/> Private note</>
										: 'Public message'}</span>
									<SupportDate value={message.createdAt}/>
								</div>
								<p>{message.body}</p>
							</li>)}
						</ol> : <p className="support-muted">No messages yet.</p>}
						<form className="support-compose" data-private={isPrivate} onSubmit={submitMessage}>
							<div aria-label="Message audience" className="support-message-modes" role="group">
								<button aria-pressed={!isPrivate} disabled={savingAction === 'message'} onClick={() => setVisibility('public')} type="button"><MessageSquare aria-hidden="true" size={15}/> Public reply</button>
								<button aria-pressed={isPrivate} disabled={savingAction === 'message'} onClick={() => setVisibility('private_note')} type="button"><LockKeyhole aria-hidden="true" size={15}/> Private note</button>
							</div>
							<textarea aria-describedby="support-message-audience" aria-label={isPrivate ? 'Private note' : 'Public reply'}
								disabled={savingAction === 'message'} maxLength={5000} onChange={(event) => {
									const body = event.target.value;
									setDrafts((previous) => ({ ...previous, [visibility]: body }));
								}}
								placeholder={isPrivate ? 'Write an internal note…' : 'Write a reply to the requester…'} required rows={5} value={messageBody}/>
							<div className="support-compose-actions">
								<span id="support-message-audience">{isPrivate ? 'Visible only to admins.' : 'Visible to the requester.'}</span>
								<Button disabled={Boolean(savingAction) || !messageBody.trim()} type="submit" variant={isPrivate ? 'outline' : 'default'}>
									{isPrivate ? <LockKeyhole aria-hidden="true" size={14}/> : <Send aria-hidden="true" size={14}/>}
									{isPrivate ? 'Add private note' : 'Send reply'}
								</Button>
							</div>
							{actionError?.scope === 'message' && <div className="inline-error" role="alert"><AlertCircle aria-hidden="true" size={17}/>{actionError.message}</div>}
							<p className="support-action-feedback" role="status">{savingAction === 'message'
								? isPrivate ? 'Adding private note…' : 'Sending reply…'
								: actionFeedback?.scope === 'message' ? actionFeedback.message : ''}</p>
						</form>
					</section>
					<aside className="support-ticket-sidebar" aria-label="Ticket information">
						<section className="detail-section support-ticket-settings" aria-labelledby="support-settings-title">
							<h2 id="support-settings-title"><SlidersHorizontal aria-hidden="true" size={17}/> Ticket settings</h2>
							<div className="support-actions">
								<label>Status<select disabled={Boolean(savingAction)} onChange={(event) => void changeStatus(event.target.value as AdminSupportStatus)} value={ticket.status}>
									{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
								</select></label>
								<label>Urgency<select disabled={Boolean(savingAction)} onChange={(event) => void changeUrgency(event.target.value as AdminSupportUrgency)} value={ticket.urgency}>
									{Object.entries(urgencyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
								</select></label>
							</div>
							<p className="support-last-activity">Last activity <SupportDate value={ticket.lastActivityAt}/></p>
							{actionError?.scope === 'settings' && <div className="inline-error" role="alert"><AlertCircle aria-hidden="true" size={17}/>{actionError.message}</div>}
							<p className="support-action-feedback" role="status">{savingAction === 'status' || savingAction === 'urgency'
								? 'Saving changes…' : actionFeedback?.scope === 'settings' ? actionFeedback.message : ''}</p>
						</section>
						<section className="detail-section support-requester-panel" aria-labelledby="support-requester-title">
							<h2 id="support-requester-title"><UserRound aria-hidden="true" size={17}/> Requester</h2>
							<Link className="education-record-link" state={fromHere} to={`/users/${ticket.requester.id}`}>{ticket.requester.name || ticket.requester.email}</Link>
							{ticket.requester.name && ticket.requester.name !== ticket.requester.email && <span className="support-muted">{ticket.requester.email}</span>}
							<div className="support-context-actions">
								<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} state={fromHere}
									to={`/users/${ticket.requester.id}?${accessParams}`}><KeyRound aria-hidden="true" size={14}/> Check game access</Link>
								{relatedAcquisitionId && <Link className="support-context-link" state={fromHere} to={`/billing/acquisitions/${relatedAcquisitionId}`}>Latest acquisition for this game</Link>}
							</div>
						</section>
						<section className="detail-section support-context-section" aria-labelledby="support-context-title">
							<h2 id="support-context-title"><ClipboardList aria-hidden="true" size={17}/> Request context</h2>
							{context.length ? <dl className="support-context-grid">
								{context.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
							</dl> : <p className="support-muted">No game or classroom details provided.</p>}
						</section>
						<section className="detail-section support-event-section" aria-labelledby="support-activity-title">
							<h2 id="support-activity-title"><History aria-hidden="true" size={17}/> Activity</h2>
							{events.length ? <ol className="support-event-list">
								{events.map((event, index) => <li key={`${event.eventType}-${event.createdAt}-${index}`}>
									<div><strong>{formatActivityValue(event.eventType)}</strong><SupportDate value={event.createdAt}/></div>
									<p>{event.previousValue && <>{formatActivityValue(event.previousValue)} <span aria-label="changed to">→</span> </>}{formatActivityValue(event.newValue)}</p>
									<small>{event.actorName}</small>
								</li>)}
							</ol> : <p className="support-muted">No activity recorded.</p>}
						</section>
					</aside>
				</div>
			</>}
		</section>
	);
}
