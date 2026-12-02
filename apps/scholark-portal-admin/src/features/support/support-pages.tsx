import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	ChevronLeft,
	ChevronRight,
	CircleAlert,
	LifeBuoy,
	MessageSquare,
	RefreshCw,
	Search,
	Send,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState,
} from 'react';
import { Link, useParams } from 'react-router-dom';

import {
	addAdminSupportTicketMessage,
	type AdminSupportCategory,
	type AdminSupportMessageVisibility,
	type AdminSupportStatus,
	type AdminSupportTicket,
	type AdminSupportUrgency,
	getAdminSupportTicket,
	getAdminSupportTicketList,
	updateAdminSupportTicketStatus,
	updateAdminSupportTicketUrgency,
} from '../../lib/admin-api';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';

const pageSize = 10;
const categoryList: AdminSupportCategory[] = [
	'general',
	'game_technical_support',
	'unlisted_institution',
	'unlisted_section',
	'unlisted_game',
];

function formatLabel(value: string): string {
	return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string): string {
	return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function getErrorMessage(error: unknown, fallback: string): string {
	return error instanceof Error ? error.message : fallback;
}

export function SupportTicketListPage() {
	const [ticketList, setTicketList] = useState<AdminSupportTicket[]>([]);
	const [total, setTotal] = useState(0);
	const [category, setCategory] = useState('');
	const [status, setStatus] = useState('');
	const [urgency, setUrgency] = useState('');
	const [searchText, setSearchText] = useState('');
	const [query, setQuery] = useState('');
	const [offset, setOffset] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		const timeout = window.setTimeout(() => {
			setQuery(searchText.trim());
			setOffset(0);
		}, 250);
		return () => window.clearTimeout(timeout);
	}, [searchText]);

	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminSupportTicketList({ category, limit: pageSize, offset, q: query, status, urgency }, controller.signal)
			.then((result) => {
				if (controller.signal.aborted) return;
				setTicketList(result.itemList);
				setTotal(result.total);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setError(getErrorMessage(requestError, 'Support requests could not be loaded.'));
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [category, offset, query, reloadKey, status, urgency]);

	function updateFilter(setFilter: (value: string) => void, value: string) {
		setFilter(value);
		setOffset(0);
	}

	const firstItem = total === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, total);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Platform</p>
					<h1 id="page-title">Support inbox</h1>
					<p className="page-description">Review requester conversations, urgency, and resolution status.</p>
				</div>
				<Button className="refresh-button" onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw size={15}/>Refresh</Button>
			</div>
			<div className="table-toolbar support-toolbar">
				<label className="search-field support-search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search by subject or requester" maxLength={200} onChange={(event) => setSearchText(event.target.value)} placeholder="Search subject or requester" value={searchText}/>
				</label>
				<label className="status-filter"><span>Category</span><select aria-label="Filter by support category" onChange={(event) => updateFilter(setCategory, event.target.value)} value={category}>
					<option value="">All categories</option>
					{categoryList.map((value) => <option key={value} value={value}>{formatLabel(value)}</option>)}
				</select></label>
				<label className="status-filter"><span>Status</span><select aria-label="Filter by support status" onChange={(event) => updateFilter(setStatus, event.target.value)} value={status}>
					<option value="">All statuses</option>
					<option value="open">Open</option>
					<option value="in_progress">In progress</option>
					<option value="resolved">Resolved</option>
				</select></label>
				<label className="status-filter"><span>Urgency</span><select aria-label="Filter by urgency" onChange={(event) => updateFilter(setUrgency, event.target.value)} value={urgency}>
					<option value="">All urgency</option>
					<option value="normal">Normal</option>
					<option value="low">Low</option>
					<option value="high">High</option>
				</select></label>
				<Button aria-pressed={urgency === 'high'} onClick={() => updateFilter(setUrgency, urgency === 'high' ? '' : 'high')} size="sm" type="button" variant={urgency === 'high' ? 'default' : 'outline'}>
					<CircleAlert size={15}/>High urgency
				</Button>
			</div>
			<div className="table-frame support-table-frame">
				<div className="institution-table-header support-table-header"><span>Request</span><span>Requester</span><span>Status</span><span>Urgency</span><span>Last activity</span></div>
				{error ? <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey((key) => key + 1)} size="sm" variant="outline">Try again</Button></div> : null}
				{isLoading ? <div aria-label="Loading support requests" className="table-loading" role="status"><span/><span/><span/><span/></div> : null}
				{!isLoading && !error && ticketList.length === 0 ? <div className="empty-state"><div className="empty-mark"><LifeBuoy size={20}/></div><strong>No support requests found</strong><p>Requests submitted through the portal will appear here.</p></div> : null}
				{!isLoading && !error && ticketList.length > 0 ? (
					<div className="institution-rows">
						{ticketList.map((ticket) => (
							<Link className="institution-row support-row" key={ticket.id} to={`/support/${ticket.id}`}>
								<div className="support-request-cell"><strong>{ticket.subject}</strong><span>{formatLabel(ticket.category)} · {ticket.id.slice(0, 8)}</span></div>
								<div className="support-requester-cell"><strong>{ticket.requester.name || ticket.requester.email}</strong><span>{ticket.requester.email}</span></div>
								<span className={`support-state support-state-${ticket.status}`}>{formatLabel(ticket.status)}</span>
								<span className={`support-urgency support-urgency-${ticket.urgency}`}>{formatLabel(ticket.urgency)}</span>
								<time className="support-activity" dateTime={ticket.lastActivityAt}>{formatDate(ticket.lastActivityAt)}</time>
							</Link>
						))}
					</div>
				) : null}
			</div>
			<div className="table-pagination">
				<span>{total === 0 ? 'No requests' : `Showing ${firstItem}–${lastItem} of ${total}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => setOffset(Math.max(0, offset - pageSize))} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= total || isLoading} onClick={() => setOffset(offset + pageSize)} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

export function SupportTicketDetailPage() {
	const { id = '' } = useParams();
	const [ticket, setTicket] = useState<AdminSupportTicket>();
	const [error, setError] = useState<string>();
	const [actionError, setActionError] = useState<string>();
	const [isLoading, setLoading] = useState(true);
	const [savingAction, setSavingAction] = useState<'message' | 'status' | 'urgency'>();
	const [visibility, setVisibility] = useState<AdminSupportMessageVisibility>('public');
	const [messageBody, setMessageBody] = useState('');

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

	async function changeStatus(status: AdminSupportStatus) {
		if (!ticket) return;
		setSavingAction('status');
		setActionError(undefined);
		try {
			setTicket(await updateAdminSupportTicketStatus(ticket.id, status));
		} catch (requestError: unknown) {
			setActionError(getErrorMessage(requestError, 'The support status could not be updated.'));
		} finally {
			setSavingAction(undefined);
		}
	}

	async function changeUrgency(urgency: AdminSupportUrgency) {
		if (!ticket) return;
		setSavingAction('urgency');
		setActionError(undefined);
		try {
			setTicket(await updateAdminSupportTicketUrgency(ticket.id, urgency));
		} catch (requestError: unknown) {
			setActionError(getErrorMessage(requestError, 'The support urgency could not be updated.'));
		} finally {
			setSavingAction(undefined);
		}
	}

	async function submitMessage(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!ticket || !messageBody.trim()) return;
		setSavingAction('message');
		setActionError(undefined);
		try {
			setTicket(await addAdminSupportTicketMessage(ticket.id, messageBody.trim(), visibility));
			setMessageBody('');
		} catch (requestError: unknown) {
			setActionError(getErrorMessage(requestError, 'The support reply could not be sent.'));
		} finally {
			setSavingAction(undefined);
		}
	}

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" to="/support"><ArrowLeft size={15}/> Support inbox</Link>
			{error ? <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div> : null}
			{isLoading ? <div className="detail-loading" role="status">Loading support request...</div> : null}
			{ticket ? (
				<>
					<div className="detail-heading support-detail-heading">
						<div className="detail-mark"><LifeBuoy size={22}/></div>
						<div>
							<p className="eyebrow">Platform / Support · {formatLabel(ticket.category)}</p>
							<h1 id="page-title">{ticket.subject}</h1>
							<p className="page-description">{ticket.requester.name || ticket.requester.email} · {ticket.requester.email}</p>
						</div>
						<span className={`support-state support-state-${ticket.status}`}>{formatLabel(ticket.status)}</span>
					</div>
					{actionError ? <div className="inline-error" role="alert"><AlertCircle size={17}/>{actionError}</div> : null}
					<div className="support-actions">
						<label><span>Status</span><select disabled={Boolean(savingAction)} onChange={(event) => void changeStatus(event.target.value as AdminSupportStatus)} value={ticket.status}>
							<option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
						</select></label>
						<label><span>Urgency</span><select disabled={Boolean(savingAction)} onChange={(event) => void changeUrgency(event.target.value as AdminSupportUrgency)} value={ticket.urgency}>
							<option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option>
						</select></label>
						<div><span>Last activity</span><time dateTime={ticket.lastActivityAt}>{formatDate(ticket.lastActivityAt)}</time></div>
					</div>
					<section className="detail-section support-context-section">
						<h2>Request context</h2>
						<dl className="detail-grid">
							<div><dt>Institution</dt><dd>{ticket.institutionName ?? 'Not provided'}</dd></div>
							<div><dt>Course</dt><dd>{ticket.courseName ?? 'Not provided'}</dd></div>
							<div><dt>Game</dt><dd>{ticket.gameTitle ?? 'Not provided'}</dd></div>
							<div><dt>Game version</dt><dd>{ticket.gameVersion ?? 'Not provided'}{gameVersionSupportSuffix(ticket)}</dd></div>
							<div><dt>Section</dt><dd>{ticket.requestedSectionName ?? 'Not provided'}</dd></div>
							<div><dt>Instructor</dt><dd>{ticket.instructorName ?? 'Not provided'}</dd></div>
						</dl>
					</section>
					<section className="detail-section support-thread-section">
						<h2><MessageSquare size={17}/>Conversation</h2>
						<ul className="support-thread">
							{(ticket.messageList ?? []).map((message) => (
								<li className={message.visibility === 'private_note' ? 'support-message support-message-private' : 'support-message'} key={message.id}>
									<div className="support-message-heading">
										<strong>{message.authorName}</strong>
										<span>{message.visibility === 'private_note' ? 'Private note' : 'Public reply'}</span>
										<time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
									</div>
									<p>{message.body}</p>
								</li>
							))}
						</ul>
						<form className="support-compose" onSubmit={submitMessage}>
							<div className="support-compose-heading"><strong>Add a message</strong><label><span>Visibility</span><select onChange={(event) => setVisibility(event.target.value as AdminSupportMessageVisibility)} value={visibility}><option value="public">Public reply</option><option value="private_note">Private note</option></select></label></div>
							<textarea maxLength={5000} onChange={(event) => setMessageBody(event.target.value)} required rows={4} value={messageBody}/>
							<div className="support-compose-actions"><span>{visibility === 'private_note' ? 'Only Admin users can see this note.' : 'The requester can see this reply.'}</span><Button disabled={Boolean(savingAction) || !messageBody.trim()} type="submit"><Send size={14}/>{savingAction === 'message' ? 'Sending...' : 'Send message'}</Button></div>
						</form>
					</section>
					<section className="detail-section support-event-section">
						<h2>Activity</h2>
						<ul className="acquisition-event-list">
							{(ticket.eventList ?? []).map((event, index) => (
								<li key={`${event.eventType}-${event.createdAt}-${index}`}>
									<div className="acquisition-event-heading"><strong>{formatLabel(event.eventType)}</strong><time dateTime={event.createdAt}>{formatDate(event.createdAt)}</time></div>
									<small>{event.actorName}{event.previousValue ? ` · ${formatLabel(event.previousValue)} → ` : ' · '}{formatLabel(event.newValue)}</small>
								</li>
							))}
						</ul>
					</section>
				</>
			) : null}
		</section>
	);
}