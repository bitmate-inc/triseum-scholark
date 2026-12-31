import { Button, buttonVariants } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Ban,
	History,
	Plus,
	RefreshCw,
	Search,
	TicketCheck,
	Users,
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
	useParams
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { AdminRecordPicker } from '../../components/admin-record-search';
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { directorySorting } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import { getAcquisitionCodeDisplay } from '../../lib/acquisition-code-display';
import {
	type AdminAcquisitionCode,
	type AdminAcquisitionCodeListResponse,
	getAdminAcquisitionCode,
	getAdminAcquisitionCodeList,
	revokeAdminAcquisitionCode,
} from '../../lib/admin-api';
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import { useEducationNavigation } from '../../lib/education-navigation';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import {
	AcquisitionCodeGenerationDialog,
	CopyAcquisitionCodesButton,
	GeneratedAcquisitionCodes,
} from './acquisition-code-generation';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const statusLabels = { active: 'Active', used: 'Used', expired: 'Expired', revoked: 'Revoked' };

function formatDate(value?: string): string {
	return value ? dateFormat.format(new Date(value)) : 'Unknown';
}

function formatPrice(price?: { currency: string; minorUnitAmount: number }): string {
	return price ? new Intl.NumberFormat(undefined, { currency: price.currency, style: 'currency' }).format(price.minorUnitAmount / 100) : 'Unavailable';
}

function gameVersionLabel(code: AdminAcquisitionCode) {
	return [
		code.publisherVersion && `Version ${code.publisherVersion}${gameVersionSupportSuffix(code)}`,
		code.language,
		code.courseType?.replaceAll('-', ' '),
	].filter(Boolean).join(' · ');
}

function AcquisitionCodeStatus({ status }: { status: AdminAcquisitionCode['status'] }) {
	return <span className={`acquisition-status is-${status}`}>{statusLabels[status]}</span>;
}

export function AcquisitionCodeListPage() {
	const { params, update, offset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const limit = useAdminPageSize(params.get('limit'));
	const isCreateOpen = params.get('tab') === 'generate';
	const [generated, setGenerated] = useState<string[]>([]);
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const institutionId = params.get('institutionId') ?? '';
	const status = params.get('status') ?? '';
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<AdminAcquisitionCodeListResponse>>();
	const sorting = directorySorting(params, update, result?.sort, 'issued-desc', 'suffix', 'status', 'expiry', 'issued', 'redeemed');
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		setLoading(true);
		setError(undefined);
		if (isSearchPending) return;

		const controller = new AbortController();
		void getAdminAcquisitionCodeList(debouncedSearch, offset, institutionId, controller.signal, status, limit, sorting.requested)
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit, sort: sorting.requested });
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Acquisition codes could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [sorting.requested, institutionId, offset, limit, reloadKey, isSearchPending, debouncedSearch, status]);

	const hasFilters = Boolean(search || institutionId || status);
	const total = result?.totalItemCount ?? 0;
	return <section className="page-content education-page acquisition-admin-page" aria-labelledby="page-title">
		<AdminPageHeading title="Acquisition codes" description="Generate institution-funded codes and track redemptions.">
			<Button onClick={() => update({ tab: 'generate' }, true)} size="sm" type="button"><Plus aria-hidden="true" size={15}/> Generate batch</Button>
			<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		{generated.length > 0 && <GeneratedAcquisitionCodes codeList={generated} onDismiss={() => setGenerated([])}/>}
		<div className="table-toolbar education-table-toolbar assignment-list-record-filters">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search acquisition codes" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search codes or games" type="search" value={search}/>
			</label>
			{sorting.select}
			<AdminSecondaryFilters count={[institutionId, status].filter(Boolean).length}>
				<AdminRecordPicker clearable emptyLabel="All institutions" kind="institutions" label="Institution" value={institutionId}
					onChange={(record) => update({ institutionId: record?.id ?? '', offset: '' })}/>
				<label className="status-filter">Status<select aria-label="Filter code status" onChange={(event) => update({ status: event.target.value, offset: '' })} value={status}>
					<option value="">All statuses</option>
					{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
				</select></label>
			</AdminSecondaryFilters>
			{hasFilters && <Button onClick={() => update({ q: '', institutionId: '', status: '', offset: '' })} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		<AdminTablePagination offset={result?.offset ?? 0} limit={result?.limit ?? limit}
			requestedLimit={limit} total={total} onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(result)}>
			<div className="table-frame acquisition-code-table-frame">
				<AdminListStatus loading={isLoading} rowCount={result?.acquisitionCodeList.length} label="acquisition codes" error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!isLoading && !error && result?.acquisitionCodeList.length === 0 && <div className="empty-state"><div className="empty-mark"><TicketCheck aria-hidden="true" size={20}/></div>
					<strong>{hasFilters ? 'No matching acquisition codes' : 'No acquisition codes yet'}</strong>
				</div>}
				{result && result.acquisitionCodeList.length > 0 && <EducationTable {...sorting.table} label="Acquisition codes" records={result.acquisitionCodeList} getId={(code) => code.id} columns={[
					{
						label: 'Code', sort: ['suffix-asc', 'suffix-desc'], cell: (code) => {
							const display = getAcquisitionCodeDisplay(code);
							return <div className="acquisition-table-cell">
								<Link className="education-record-link" state={fromHere} to={`/acquisition-codes/${code.id}`}>{display.fullCode ? <code>{display.fullCode}</code> : display.label}</Link>
								{!display.fullCode && <small>{display.invitation ? 'Recipient-specific link' : 'Full code unavailable'}</small>}
							</div>;
						},
					},
					{
						label: 'Section', cell: (code) => <div className="acquisition-table-cell">
							<strong>{code.sectionName ?? 'Unassigned section'}</strong><small>{code.institutionName ?? 'Institution unavailable'}</small>
						</div>
					},
					{
						label: 'Game', cell: (code) => <div className="acquisition-table-cell">
							<strong>{code.gameTitle ?? 'Unavailable'}</strong><small>{gameVersionLabel(code)}</small>
						</div>
					},
					{ label: 'Status', sort: ['status-asc', 'status-desc'], cell: (code) => <AcquisitionCodeStatus status={code.status}/> },
					{ label: 'Valid through', sort: ['expiry-asc', 'expiry-desc'], cell: (code) => <time dateTime={code.expiresAt}>{formatDate(code.expiresAt)}</time> },
					{ label: 'Issued', sort: ['issued-asc', 'issued-desc'], cell: (code) => <time dateTime={code.createdAt}>{formatDate(code.createdAt)}</time> },
					{ label: 'Redeemed', sort: ['redeemed-asc', 'redeemed-desc'], cell: (code) => code.redemptionCount.toLocaleString() },
				]}/>}
			</div>
		</AdminTablePagination>
		{isCreateOpen && <AcquisitionCodeGenerationDialog initialInstitutionId={institutionId} onClose={() => update({ tab: '' }, true)}
			onGenerated={(codes) => {
				setGenerated(codes);
				update({ tab: '', offset: '' }, true);
				setReloadKey((key) => key + 1);
			}}/>}
	</section>;
}

export function AcquisitionCodeDetailPage() {
	const { id = '' } = useParams();
	const { back } = useAdminNavigation();
	const { params, offset } = useAdminFilters();
	const redemptionOffset = params.get('tab') === 'redemptions' ? offset : 0;
	const eventOffset = params.get('tab') === 'activity' ? offset : 0;
	const [loaded, setLoaded] = useState<{ code: AdminAcquisitionCode; redemptionOffset: number; eventOffset: number }>();
	const code = loaded?.code.id === id ? loaded.code : undefined;
	const loading = loaded?.redemptionOffset !== redemptionOffset || loaded?.eventOffset !== eventOffset;
	const [error, setError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setError(undefined);
		void getAdminAcquisitionCode(id, controller.signal, redemptionOffset, eventOffset).then((value) => {
			if (!controller.signal.aborted) setLoaded({ code: value, redemptionOffset, eventOffset });
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Acquisition code could not be loaded.');
		});
		return () => controller.abort();
	}, [id, reload, redemptionOffset, eventOffset]);

	return <section className="page-content education-page acquisition-admin-page" aria-labelledby="page-title">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/acquisition-codes'}><ArrowLeft aria-hidden="true" size={15}/> {adminReturnLabel(back?.path, 'Back to acquisition codes')}</Link>
		{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReload((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
		{!error && !code && <div className="detail-loading" role="status">Loading acquisition code…</div>}
		{code && <AcquisitionCodeDetails code={code} key={code.id} loading={loading} onUpdate={(value) => setLoaded({ code: value, redemptionOffset, eventOffset })}/>}
	</section>;
}

const detailTabs = [
	['overview', 'Overview'],
	['redemptions', 'Redemptions'],
	['activity', 'Activity'],
] as const;

function AcquisitionCodeDetails({ code, onUpdate, loading }: { loading: boolean; code: AdminAcquisitionCode; onUpdate: (code: AdminAcquisitionCode) => void }) {
	const { hash, search, state } = useLocation();
	const { fromHere } = useAdminNavigation();
	const { fromHere: educationFromHere } = useEducationNavigation();
	const { offset, update } = useAdminFilters();
	const onOffset = (next: number) => update({ offset: next ? String(next) : '' });
	const requestedTab = new URLSearchParams(search).get('tab');
	const tab = detailTabs.find(([value]) => value === requestedTab)?.[0] ?? (hash.startsWith('#code-') ? 'activity' : 'overview');
	const display = getAcquisitionCodeDisplay(code);
	const [isRevoking, setRevoking] = useState(false);
	const [revokeNotice, setRevokeNotice] = useState<string>();
	const revocationEvent = code.eventList.find(({ eventType }) => eventType === 'code_revoked');
	const assignmentPath = code.sectionGameListingId ? `/section-game-listings/${code.sectionGameListingId}` : undefined;

	useEffect(() => {
		if (tab !== 'activity' || !hash.startsWith('#code-')) return;
		const target = document.getElementById(hash.slice(1));
		target?.focus({ preventScroll: true });
		target?.scrollIntoView({ block: 'center' });
	}, [code.eventList, hash, tab]);

	async function revoke(reason: string) {
		await revokeAdminAcquisitionCode(code.id, reason);
		onUpdate({ ...code, status: 'revoked' });
		setRevoking(false);
		setRevokeNotice('Code revoked.');
		try {
			onUpdate(await getAdminAcquisitionCode(code.id, undefined, tab === 'redemptions' ? offset : 0, tab === 'activity' ? offset : 0));
		} catch {
			setRevokeNotice('Code revoked. Reload to see the updated activity.');
		}
	}

	return <>
		<header className="detail-heading education-record-heading">
			<div className="detail-mark"><TicketCheck aria-hidden="true" size={22}/></div>
			<div>
				<h1 id="page-title">{display.fullCode ? <code>{display.fullCode}</code> : display.label}</h1>
				{code.gameTitle && <p className="page-description">{code.gameTitle}{gameVersionLabel(code) && ` · ${gameVersionLabel(code)}`}</p>}
			</div>
			<div className="institution-detail-actions">
				<AcquisitionCodeStatus status={code.status}/>
				{display.fullCode && code.status === 'active' && <CopyAcquisitionCodesButton key={display.fullCode} codeList={[display.fullCode]}/>}
				{code.status === 'active' && <Button onClick={() => setRevoking(true)} size="sm" type="button" variant="outline">
					<Ban aria-hidden="true" size={14}/> Revoke code
				</Button>}
			</div>
		</header>
		<nav aria-label="Acquisition code workspace" className="institution-detail-tabs">
			{detailTabs.map(([value, label]) => <Link aria-current={tab === value ? 'page' : undefined} key={value} state={state} to={`?tab=${value}`}>{label}</Link>)}
		</nav>
		<div className="education-tabpanel">
			{revokeNotice && <div className="acquisition-code-notice" role="status">
				<span>{revokeNotice}</span>
				{revocationEvent && <Link className="education-record-link" state={state} to={`?tab=activity#code-event-${revocationEvent.id}`}>View code activity</Link>}
			</div>}
			{tab === 'overview' && <>
				{!display.fullCode && <div className="acquisition-code-notice">
					<span>{display.invitation ? 'This invitation was sent to a specific recipient.' : 'The full code is unavailable. Use the last four characters to identify this record.'}</span>
				</div>}
				<div className="acquisition-overview">
					<section className="detail-section" aria-labelledby="acquisition-terms-title">
						<h2 id="acquisition-terms-title">Code details</h2>
						<dl className="detail-grid">
							<div><dt>Issued</dt><dd>{formatDate(code.createdAt)}</dd></div>
							<div><dt>Valid through</dt><dd>{formatDate(code.expiresAt)}</dd></div>
							<div><dt>Redemptions</dt><dd><Link state={state} to="?tab=redemptions">{code.redemptionCount.toLocaleString()}</Link></dd></div>
							{code.revokedAt && <div><dt>Revoked</dt><dd>{formatDate(code.revokedAt)}</dd></div>}
						</dl>
					</section>
					<section className="detail-section" aria-labelledby="acquisition-assignment-title">
						<div className="admin-panel-heading">
							<h2 id="acquisition-assignment-title">Assignment</h2>
							{assignmentPath && <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} state={fromHere} to={`${assignmentPath}#section-game-acquisition-code-title`}>Manage listing codes</Link>}
						</div>
						<dl className="detail-grid">
							<div><dt>Institution</dt><dd>{code.institutionId && code.institutionName ? <Link state={educationFromHere} to={`/institutions/${code.institutionId}`}>{code.institutionName}</Link> : 'Unavailable'}</dd></div>
							<div><dt>Section</dt><dd>{code.sectionId && code.sectionName ? <Link state={educationFromHere} to={`/sections/${code.sectionId}`}>{code.sectionName}</Link> : 'Unavailable'}</dd></div>
							<div><dt>License duration</dt><dd>{formatLicenseTerms(code)}</dd></div>
							<div><dt>Listing price</dt><dd>{formatPrice(code.price)}{code.designatedPayor && <small className="acquisition-detail-payor">{code.designatedPayor === 'institution' ? 'Institution pays' : 'Student pays'}</small>}</dd></div>
						</dl>
					</section>
				</div>
			</>}
			{tab === 'redemptions' && <section aria-labelledby="acquisition-redemption-title">
				<div className="education-list-heading"><h2 id="acquisition-redemption-title">Redemptions <span className="education-muted">({code.redemptionCount.toLocaleString()})</span></h2></div>
				<AdminTablePagination offset={offset} limit={50} total={code.redemptionCount} onOffset={onOffset} loading={loading}>
					<div className="table-frame">
						{code.redemptionList.length > 0 ? <EducationTable label="Code redemptions" records={code.redemptionList} getId={(item) => item.id} columns={[
							{ label: 'User', cell: (item) => <Link className="education-record-link" state={fromHere} to={`/users/${item.userId}?tab=access`}>{item.userName}</Link> },
							{ label: 'Email', cell: (item) => item.userEmail },
							{ label: 'Redeemed', cell: (item) => <time dateTime={item.redeemedAt}>{formatDate(item.redeemedAt)}</time> },
						]}/> : <div className="empty-state"><div className="empty-mark"><Users aria-hidden="true" size={20}/></div><strong>No redemptions yet</strong></div>}
					</div>
				</AdminTablePagination>
			</section>}
			{tab === 'activity' && <section aria-labelledby="code-activity">
				<div className="education-list-heading"><h2 id="code-activity" tabIndex={-1}>Code activity</h2></div>
				<AdminTablePagination offset={offset} limit={50} total={code.eventCount} onOffset={onOffset} loading={loading}>
					<div className="table-frame">
						{code.eventList.length > 0 ? <ol className="acquisition-event-list">{code.eventList.map((event) => <li className={hash === `#code-event-${event.id}` ? 'is-targeted' : undefined}
							id={`code-event-${event.id}`} key={event.id} tabIndex={-1}>
							<div className="acquisition-event-heading"><strong>{event.eventType.replaceAll('_', ' ')}</strong><time dateTime={event.createdAt}>{dateTimeFormat.format(new Date(event.createdAt))}</time></div>
							<p>{event.actorName ?? event.actorType}</p>
							{event.reason && <p className="acquisition-event-reason">{event.reason}</p>}
						</li>)}</ol> : <div className="empty-state"><div className="empty-mark"><History aria-hidden="true" size={20}/></div><strong>No code events recorded</strong></div>}
					</div>
				</AdminTablePagination>
			</section>}
		</div>
		{isRevoking && <RevokeCodeDialog label={display.label} gameTitle={code.gameTitle} onClose={() => setRevoking(false)} onRevoke={revoke}/>}
	</>;
}

function RevokeCodeDialog({ label, gameTitle, onClose, onRevoke }: {
	label: string;
	gameTitle?: string;
	onClose: () => void;
	onRevoke: (reason: string) => Promise<void>;
}) {
	const [reason, setReason] = useState('');
	const [error, setError] = useState<string>();
	const [review, setReview] = useState(false);
	const [busy, setBusy] = useState(false);
	const reasonRef = useRef<HTMLTextAreaElement>(null);
	const backRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		(review ? backRef.current : reasonRef.current)?.focus();
	}, [review]);

	async function save() {
		if (busy) return;
		setBusy(true);
		setError(undefined);
		try {
			await onRevoke(reason.trim());
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Acquisition code could not be revoked.');
		} finally {
			setBusy(false);
		}
	}

	function prepare(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (reason.trim()) setReview(true);
	}

	return <Modal title={review ? 'Review code revocation' : 'Revoke code'} description={gameTitle ? `${label} · ${gameTitle}` : label}
		className="acquisition-editor-modal" closeLabel="Close revocation editor" busy={busy} onClose={() => review ? setReview(false) : onClose()}
		discard={!review && reason ? { message: 'Discard your revocation reason?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' } : undefined}>
		{(requestClose) => <>
			<div className="acquisition-revoke-notice">Revoking this code blocks future redemptions. Existing licenses keep their current terms.</div>
			{review ? <div className="acquisition-revoke-review">
				<dl><dt>Reason</dt><dd>{reason.trim()}</dd></dl>
				{error && <p className="institution-form-error" role="alert"><AlertCircle aria-hidden="true" size={16}/>{error}</p>}
				<div className="scholark-modal-actions">
					<Button ref={backRef} onClick={() => setReview(false)} disabled={busy} size="sm" type="button" variant="outline">Back to edit</Button>
					<Button className="acquisition-revoke-confirm" onClick={() => void save()} disabled={busy} size="sm" type="button"><Ban aria-hidden="true" size={14}/>{busy ? 'Revoking…' : 'Revoke code'}</Button>
				</div>
			</div> : <form className="institution-form acquisition-editor-form" onSubmit={prepare}>
				<div className="institution-form-fields">
					<label className="institution-form-description" htmlFor="acquisition-revoke-reason"><FormFieldLabel>Reason</FormFieldLabel></label>
					<textarea className="institution-form-description" id="acquisition-revoke-reason" maxLength={1000} ref={reasonRef}
						onChange={(event) => { setReason(event.target.value); setError(undefined); }} required rows={3} value={reason}/>
				</div>
				<div className="institution-form-actions">
					<Button onClick={() => requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
					<Button disabled={!reason.trim()} size="sm" type="submit">Review revocation</Button>
				</div>
			</form>}
		</>}
	</Modal>;
}
