import { Button, buttonVariants } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	BarChart3,
	CreditCard,
	Download,
	History,
	KeyRound,
	RefreshCw,
	Search,
	ShoppingBag,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';
import {
	Link,
	useLocation,
	useParams
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminPageHeading } from '../../components/admin-page-heading';
import { directorySorting, type TableSort } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { DateField } from '../../components/date-field';
import { type EducationColumn, EducationTable } from '../../components/education-table';
import {
	type AdminAcquisitionReport,
	type AdminBillingAcquisition,
	type AdminBillingAcquisitionDetail,
	type AdminBillingLicense,
	type AdminBillingPaymentAttempt,
	type AdminBillingPaymentDetail,
	type AdminInstitutionLicenseReport,
	type AdminPublisherAcquisitionReport,
	getAdminAcquisition,
	getAdminAcquisitionList,
	getAdminAcquisitionReport,
	getAdminLicenseList,
	getAdminPaymentAttempt,
	getAdminPaymentAttemptList,
} from '../../lib/admin-api';
import {
	adminReturnLabel,
	useAdminFilters,
	useAdminNavigation
} from '../../lib/admin-navigation';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const recordTypes = [
	{ label: 'Acquisitions', value: 'acquisitions', icon: ShoppingBag },
	{ label: 'Orders', value: 'orders', icon: ShoppingBag },
	{ label: 'Payments', value: 'payment-attempts', icon: CreditCard },
	{ label: 'Licenses', value: 'licenses', icon: KeyRound },
] as const;

type RecordType = typeof recordTypes[number]['value'];
type BillingRecord = {
	createdAt?: string;
	detailPath?: string;
	gameTitle: string;
	id: string;
	price?: string;
	startsAt?: string;
	endsAt?: string;
	fulfilledAt?: string;
	licenseTerms?: string;
	status: string;
	userEmail: string;
	userName: string;
};

const recordFilters = {
	acquisitions: { label: 'Method', options: [['user_paid', 'User paid'], ['institution_funded', 'Institution funded'], ['complimentary', 'Complimentary']] },
	orders: undefined,
	'payment-attempts': { label: 'Status', options: [['pending', 'Pending'], ['fulfilled', 'Fulfilled'], ['failed', 'Failed'], ['reconciliation_required', 'Reconciliation required']] },
	licenses: { label: 'Status', options: [['active', 'Active'], ['scheduled', 'Scheduled'], ['expired', 'Expired']] },
};

function formatPrice(currency: string, minorUnitAmount: number): string {
	return new Intl.NumberFormat(undefined, { currency, style: 'currency' }).format(minorUnitAmount / 100);
}

function BillingDate({ value, withTime = false }: { value?: string; withTime?: boolean }) {
	return value ? <time dateTime={value}>{(withTime ? dateTimeFormat : dateFormat).format(new Date(value))}</time>
		: <span className="education-muted">Unknown</span>;
}

function BillingStatus({ value }: { value: string }) {
	return <span className={`billing-state billing-state-${value}`}>{value.replaceAll('_', ' ')}</span>;
}

function acquisitionRows(acquisitions: AdminBillingAcquisition[]): BillingRecord[] {
	return acquisitions.map((item) => ({
		createdAt: item.createdAt,
		detailPath: `/billing/acquisitions/${item.id}`,
		gameTitle: item.gameTitle,
		id: item.id,
		price: formatPrice(item.price.currency, item.price.minorUnitAmount),
		status: item.mechanism,
		userEmail: item.userEmail,
		userName: item.userName,
	}));
}

function paymentRows(payments: AdminBillingPaymentAttempt[]): BillingRecord[] {
	return payments.map((item) => ({
		createdAt: item.createdAt,
		detailPath: `/billing/payment-attempts/${item.id}`,
		gameTitle: item.gameTitle,
		id: item.id,
		fulfilledAt: item.fulfilledAt,
		licenseTerms: formatLicenseTerms(item),
		price: formatPrice(item.price.currency, item.price.minorUnitAmount),
		status: item.status,
		userEmail: item.userEmail,
		userName: item.userName,
	}));
}

function licenseRows(licenses: AdminBillingLicense[]): BillingRecord[] {
	return licenses.map((item) => ({
		createdAt: item.createdAt,
		gameTitle: item.gameTitle,
		id: item.id,
		startsAt: item.startAt,
		endsAt: item.endAt,
		status: item.status,
		userEmail: item.userEmail,
		userName: item.userName,
	}));
}

type BillingPage = AdminListPage<{ itemList: BillingRecord[]; totalItemCount: number; recordType: RecordType }>;

async function loadBillingPage(recordType: RecordType, query: string, offset: number, limit: number, filter: string, signal: AbortSignal, sort: string): Promise<BillingPage> {
	if (recordType === 'acquisitions') {
		const response = await getAdminAcquisitionList(query, offset, filter, signal, undefined, limit, sort);
		return { itemList: acquisitionRows(response.acquisitionList), totalItemCount: response.totalItemCount, offset, limit, recordType, sort };
	}
	if (recordType === 'licenses') {
		const response = await getAdminLicenseList(query, offset, filter, signal, limit, sort);
		return { itemList: licenseRows(response.licenseList), totalItemCount: response.totalItemCount, offset, limit, recordType, sort };
	}
	const response = await getAdminPaymentAttemptList(query, offset, recordType === 'orders' ? 'fulfilled' : filter, signal, limit, sort);
	return { itemList: paymentRows(response.paymentAttemptList), totalItemCount: response.totalItemCount, offset, limit, recordType, sort };
}

export function BillingListPage() {
	const { params, update, offset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const recordType = recordTypes.find(({ value }) => value === params.get('tab'))?.value ?? 'acquisitions';
	const limit = useAdminPageSize(params.get('limit'));
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const filter = params.get('filter') ?? '';
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<BillingPage>();
	const sorting = directorySorting(params, update, result?.recordType === recordType ? result.sort : undefined, 'recorded-desc', 'recorded', 'game',
		...(recordType === 'licenses' ? ['start', 'end'] as const : recordType === 'acquisitions'
			? ['method', 'amount'] as const : ['status', 'amount'] as const));
	const [error, setError] = useState<{ recordType: RecordType; message: string }>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		setLoading(true);
		setError(undefined);
		if (isSearchPending) return;

		const controller = new AbortController();
		void loadBillingPage(recordType, debouncedSearch, offset, limit, filter, controller.signal, sorting.requested)
			.then((page) => {
				if (!controller.signal.aborted) setResult(page);
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError({ recordType, message: cause instanceof Error ? cause.message : 'Billing records could not be loaded.' });
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [sorting.requested, filter, offset, limit, recordType, reloadKey, isSearchPending, debouncedSearch]);

	const page = result?.recordType === recordType ? result : undefined;
	const requestError = error?.recordType === recordType ? error.message : undefined;
	const loading = isLoading || (!page && !requestError);
	const total = page?.totalItemCount ?? 0;
	const filterConfig = recordFilters[recordType];

	return <section className="page-content billing-admin-page" aria-labelledby="page-title">
		<AdminPageHeading title="Billing &amp; acquisitions" description="Review purchases, payment outcomes, and issued game licenses.">
			<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} state={fromHere} to="/billing/reports"><BarChart3 aria-hidden="true" size={15}/> Reports</Link>
			<Button onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div aria-label="Billing record type" className="billing-workspace-tabs" role="group">
			{recordTypes.map(({ icon: Icon, label, value }) => <button aria-pressed={recordType === value} key={value}
				onClick={() => update({ tab: value, filter: '', offset: '', sort: '' })} type="button"><Icon aria-hidden="true" size={15}/>{label}</button>)}
		</div>
		<div className="table-toolbar education-table-toolbar">
			<label className="search-field"><Search aria-hidden="true" size={17}/>
				<input aria-label="Search billing records" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
					placeholder="Search users or games" type="search" value={search}/>
			</label>
			{sorting.select}
			{filterConfig && <label className="status-filter">{filterConfig.label}<select aria-label={`Filter ${recordType} records`}
				onChange={(event) => update({ filter: event.target.value, offset: '' })} value={filter}>
				<option value="">All records</option>
				{filterConfig.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
			</select></label>}
			{(search || filter) && <Button onClick={() => update({ q: '', filter: '', offset: '' })} size="sm" type="button" variant="ghost">Clear filters</Button>}
		</div>
		{recordType === 'orders' && <p className="billing-caption">Completed checkout orders</p>}
		<AdminTablePagination offset={page?.offset ?? 0} limit={page?.limit ?? limit}
			requestedLimit={limit} total={total} onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={loading || Boolean(requestError)} ready={Boolean(page)}>
			<div className="table-frame billing-data-table">
				<AdminListStatus loading={loading} rowCount={page?.itemList.length} label="billing records" error={requestError} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!loading && !requestError && page?.itemList.length === 0 && <div className="empty-state"><div className="empty-mark"><CreditCard aria-hidden="true" size={20}/></div>
					<strong>{search || filter ? 'No matching records' : `No ${recordTypes.find(({ value }) => value === recordType)?.label.toLowerCase()} yet`}</strong>
				</div>}
				{page && page.itemList.length > 0 && <BillingTable sorting={sorting.table} records={page.itemList} recordType={recordType}/>}
			</div>
		</AdminTablePagination>
	</section>;
}

function BillingTable({ sorting, records, recordType }: { sorting: TableSort; records: BillingRecord[]; recordType: RecordType }) {
	const { fromHere } = useAdminNavigation();
	const columns: EducationColumn<BillingRecord>[] = [
		{
			label: 'User', cell: ({ userEmail, userName }) => <div className="billing-cell">
				<strong>{userName || userEmail}</strong>{userName && userName !== userEmail && <small>{userEmail}</small>}
			</div>,
		},
		{
			label: 'Game', sort: ['game-asc', 'game-desc'], cell: ({ detailPath, gameTitle }) => detailPath
				? <Link className="education-record-link" state={fromHere} to={detailPath}>{gameTitle}</Link>
				: <strong>{gameTitle}</strong>,
		},
	];
	if (recordType !== 'orders') {
		columns.push({ label: recordType === 'acquisitions' ? 'Method' : 'Status', sort: recordType === 'acquisitions' ? ['method-asc', 'method-desc'] : ['status-asc', 'status-desc'], cell: (item) => <BillingStatus value={item.status}/> });
	}
	if (recordType === 'licenses') {
		columns.push({ label: 'Starts', sort: ['start-asc', 'start-desc'], cell: (item) => <BillingDate value={item.startsAt}/> }, { label: 'Ends', sort: ['end-asc', 'end-desc'], cell: (item) => <BillingDate value={item.endsAt}/> });
	} else {
		columns.push({
			label: recordType === 'acquisitions' ? 'Recorded price' : 'Price', sort: ['amount-asc', 'amount-desc'],
			cell: (item) => <div className="billing-cell"><strong className="billing-money">{item.price}</strong>{item.status === 'complimentary' && <small>List price</small>}</div>,
		});
		if (recordType !== 'acquisitions') columns.push({ label: 'License term', cell: (item) => item.licenseTerms });
		if (recordType === 'orders') columns.push({ label: 'Fulfilled', cell: (item) => <BillingDate value={item.fulfilledAt}/> });
	}
	columns.push({ label: 'Recorded', sort: ['recorded-asc', 'recorded-desc'], cell: (item) => <BillingDate value={item.createdAt}/> });
	return <EducationTable {...sorting} label="Billing records" records={records} getId={(item) => item.id} columns={columns}/>;
}
function csvCell(value: string | number | undefined): string {
	return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function downloadCsv(fileName: string, headerList: string[], rowList: Array<Array<string | number | undefined>>): void {
	const content = [headerList, ...rowList].map((row) => row.map(csvCell).join(',')).join('\r\n');
	const objectUrl = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
	const anchor = document.createElement('a');
	anchor.href = objectUrl;
	anchor.download = fileName;
	anchor.click();
	window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

type AcquisitionReportView = 'publisher' | 'institution';

export function AcquisitionReportPage() {
	const { back } = useAdminNavigation();
	const { params, update, offset } = useAdminFilters();
	const reportView: AcquisitionReportView = params.get('view') === 'institution' ? 'institution' : 'publisher';
	const from = params.get('from') ?? '';
	const to = params.get('to') ?? '';
	const limit = useAdminPageSize(params.get('limit'));
	const [reloadKey, setReloadKey] = useState(0);
	const [report, setReport] = useState<AdminAcquisitionReport & { from: string; to: string }>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		void getAdminAcquisitionReport(from, to, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setReport({ ...value, from, to });
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Acquisition reports could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [from, to, reloadKey]);

	const publisherView = reportView === 'publisher';
	const reportTitle = publisherView ? 'Publisher sales report' : 'Institution license report';
	const total = (publisherView ? report?.publisherReportList.length : report?.institutionReportList.length) ?? 0;
	const pageOffset = Math.min(offset, Math.max(0, Math.ceil(total / limit) - 1) * limit);
	const currentRange = report?.from === from && report?.to === to;
	const canExport = Boolean(report && currentRange && total && !isLoading && !error);

	const exportReport = () => {
		if (!report || !canExport) {
			return;
		}

		if (reportView === 'publisher') {
			downloadCsv(`publisher-sales-${from || 'earliest'}-to-${to || 'latest'}.csv`, [
				'Publisher', 'Game', 'Currency', 'Paid acquisitions', 'Paid amount', 'Institution revenue', 'Total revenue', 'Institution-funded license activations',
			], report.publisherReportList.map((item) => [
				item.publisherName,
				item.gameTitle,
				item.currency,
				item.paidAcquisitionCount,
				(item.paidSalesMinorUnitAmount / 100).toFixed(2),
				(item.institutionRevenueMinorUnitAmount / 100).toFixed(2),
				((item.paidSalesMinorUnitAmount + item.institutionRevenueMinorUnitAmount) / 100).toFixed(2),
				item.institutionFundedLicenseCount,
			]));
			return;
		}

		downloadCsv(`institution-licenses-${from || 'earliest'}-to-${to || 'latest'}.csv`, [
			'Institution', 'Section', 'Game', 'Publisher', 'Publisher version', 'Codes issued', 'Code redemptions',
			'Unique code redeemers', 'Licenses granted', 'Unique licensees', 'Active licenses', 'Scheduled licenses',
			'Expired licenses', 'Included licenses', 'Currency', 'Institution revenue',
		], report.institutionReportList.map((item) => [
			item.institutionName,
			item.sectionName,
			item.gameTitle,
			item.publisherName,
			item.publisherVersion,
			item.codeIssuedCount,
			item.codeRedemptionCount,
			item.uniqueCodeRedeemerCount,
			item.institutionFundedLicenseCount,
			item.uniqueLicenseeCount,
			item.activeLicenseCount,
			item.scheduledLicenseCount,
			item.expiredLicenseCount,
			item.includedLicenseQuantity,
			item.currency,
			item.currency ? (item.institutionRevenueMinorUnitAmount / 100).toFixed(2) : undefined,
		]));
	};

	return <section className="page-content billing-admin-page" aria-labelledby="page-title">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/billing'}><ArrowLeft aria-hidden="true" size={15}/> Billing &amp; acquisitions</Link>
		<AdminPageHeading title="Acquisition reports" description="Review publisher sales and institution-funded licenses.">
			<Button disabled={!canExport} onClick={exportReport} size="sm" type="button" variant="outline"><Download aria-hidden="true" size={15}/>
				{publisherView ? 'Export publisher sales CSV' : 'Export institution licenses CSV'}
			</Button>
			<Button disabled={isLoading} onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/> Refresh</Button>
		</AdminPageHeading>
		<div aria-label="Acquisition report type" className="billing-workspace-tabs" role="group">
			<button aria-pressed={publisherView} onClick={() => update({ view: 'publisher', offset: '' })} type="button"><ShoppingBag aria-hidden="true" size={15}/> Publisher sales</button>
			<button aria-pressed={!publisherView} onClick={() => update({ view: 'institution', offset: '' })} type="button"><KeyRound aria-hidden="true" size={15}/> Institution licenses</button>
		</div>
		<div className="billing-report-filter-panel">
			<ReportDateFilter key={`${from}:${to}`} from={from} to={to} loading={isLoading}
				onApply={(start, end) => update({ from: start, to: end, offset: '' })}/>
			<div className="billing-report-explanation">
				{report && <p><strong>{report.from || report.to
					? `${report.from || 'Earliest records'} to ${report.to || 'latest records'}`
					: 'All dates'}</strong></p>}
				<p>{publisherView
					? 'Paid amounts use acquisition dates. Institution revenue uses package start and additional license grant dates.'
					: 'License counts use acquisition dates. Status reflects the current license state, and included licenses count across the listing’s lifetime.'}</p>
			</div>
		</div>
		<AdminTablePagination offset={pageOffset} limit={limit} total={total}
			onOffset={(next) => update({ offset: next ? String(next) : '' })}
			onLimit={(next) => update({ limit: String(next), offset: '' })} loading={isLoading || Boolean(error)} ready={Boolean(report)}>
			<div className="table-frame billing-data-table billing-report-table">
				<AdminListStatus loading={isLoading} label={reportTitle.toLowerCase()} rowCount={report ? total : undefined} error={error} onRetry={() => setReloadKey((key) => key + 1)}/>
				{!isLoading && !error && report && !total && <div className="empty-state"><div className="empty-mark"><BarChart3 aria-hidden="true" size={20}/></div>
					<strong>{publisherView ? 'No revenue or acquisitions found' : 'No institution-funded listings found'}</strong>
				</div>}
				{report && total > 0 && (publisherView
					? <PublisherSalesTable records={report.publisherReportList.slice(pageOffset, pageOffset + limit)}/>
					: <InstitutionLicenseTable records={report.institutionReportList.slice(pageOffset, pageOffset + limit)}/>)}
			</div>
		</AdminTablePagination>
	</section>;
}

function ReportDateFilter({ from, to, loading, onApply }: {
	from: string;
	to: string;
	loading: boolean;
	onApply: (from: string, to: string) => void;
}) {
	const [draftFrom, setDraftFrom] = useState(from);
	const [draftTo, setDraftTo] = useState(to);

	function apply(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		onApply(draftFrom, draftTo);
	}

	return <form className="billing-report-date-form" onSubmit={apply}>
		<DateField clearable label="From" ariaLabel="Report start date" value={draftFrom} onChange={setDraftFrom} type="date"/>
		<DateField clearable label="To" ariaLabel="Report end date" value={draftTo} onChange={setDraftTo} type="date" min={draftFrom} endDate/>
		<div className="billing-heading-actions">
			<Button disabled={loading} size="sm" type="submit">Apply dates</Button>
			{(from || to) && <Button disabled={loading} onClick={() => onApply('', '')} size="sm" type="button" variant="ghost">Clear dates</Button>}
		</div>
	</form>;
}

function PublisherSalesTable({ records }: { records: AdminPublisherAcquisitionReport[] }) {
	const { fromHere } = useAdminNavigation();
	return <EducationTable label="Publisher sales report" records={records} getId={(item) => `${item.publisherId}:${item.gameId}:${item.currency}`} columns={[
		{
			label: 'Publisher / game', cell: (item) => <div className="billing-cell">
				<Link className="education-record-link" state={fromHere} to={`/publishers/${item.publisherId}`}>{item.publisherName}</Link>
				<Link className="billing-secondary-link" state={fromHere} to={`/games/${item.gameId}`}>{item.gameTitle}</Link>
			</div>,
		},
		{ label: 'Paid acquisitions', cell: (item) => item.paidAcquisitionCount.toLocaleString() },
		{ label: 'Recorded paid amount', cell: (item) => <span className="billing-money">{formatPrice(item.currency, item.paidSalesMinorUnitAmount)}</span> },
		{ label: 'Institution revenue', cell: (item) => <span className="billing-money">{formatPrice(item.currency, item.institutionRevenueMinorUnitAmount)}</span> },
		{ label: 'Total revenue', cell: (item) => <strong className="billing-money">{formatPrice(item.currency, item.paidSalesMinorUnitAmount + item.institutionRevenueMinorUnitAmount)}</strong> },
		{ label: 'Institution activations', cell: (item) => item.institutionFundedLicenseCount.toLocaleString() },
	]}/>;
}

function ReportCounts({ entries }: { entries: [string, number][] }) {
	return <ul className="billing-report-counts">{entries.map(([label, count]) => <li key={label}>
		<span>{label}</span><strong>{count.toLocaleString()}</strong>
	</li>)}</ul>;
}

function InstitutionLicenseTable({ records }: { records: AdminInstitutionLicenseReport[] }) {
	const { fromHere } = useAdminNavigation();
	return <EducationTable label="Institution license report" records={records} getId={(item) => item.listingId} columns={[
		{
			label: 'Institution / listing', cell: (item) => <div className="billing-cell">
				<strong>{item.institutionName}</strong>
				<Link className="education-record-link" state={fromHere} to={`/section-game-listings/${item.listingId}`}>{item.gameTitle}</Link>
				<small>{item.sectionName} · v{item.publisherVersion}{gameVersionSupportSuffix(item)}</small>
			</div>,
		},
		{ label: 'Codes', cell: (item) => <ReportCounts entries={[[ 'Issued', item.codeIssuedCount ], [ 'Redeemed', item.codeRedemptionCount ]]}/> },
		{ label: 'People', cell: (item) => <ReportCounts entries={[[ 'Redeemers', item.uniqueCodeRedeemerCount ], [ 'Licensees', item.uniqueLicenseeCount ]]}/> },
		{ label: 'Licenses granted', cell: (item) => item.institutionFundedLicenseCount.toLocaleString() },
		{ label: 'Current status', cell: (item) => <ReportCounts entries={[[ 'Active', item.activeLicenseCount ], [ 'Scheduled', item.scheduledLicenseCount ], [ 'Expired', item.expiredLicenseCount ]]}/> },
		{ label: 'Included licenses', cell: (item) => item.includedLicenseQuantity?.toLocaleString() ?? '—' },
		{ label: 'Institution revenue', cell: (item) => item.currency ? <span className="billing-money">{formatPrice(item.currency, item.institutionRevenueMinorUnitAmount)}</span> : '—' },
	]}/>;
}

export function AcquisitionDetailPage() {
	const { id = '' } = useParams();
	return <BillingAcquisitionPage id={id} key={id}/>;
}

function BillingAcquisitionPage({ id }: { id: string }) {
	const { back } = useAdminNavigation();
	const [acquisition, setAcquisition] = useState<AdminBillingAcquisitionDetail>();
	const [error, setError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setError(undefined);
		void getAdminAcquisition(id, controller.signal).then((value) => {
			if (!controller.signal.aborted) setAcquisition(value);
		}).catch((cause) => {
			if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Acquisition details could not be loaded.');
		});
		return () => controller.abort();
	}, [id, reload]);

	return <section className="page-content billing-admin-page" aria-labelledby="page-title">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/billing'}><ArrowLeft aria-hidden="true" size={15}/>
			{adminReturnLabel(back?.path, 'Billing & acquisitions')}
		</Link>
		{error && <div className="detail-error" role="alert"><AlertCircle aria-hidden="true" size={18}/><span>{error}</span><Button onClick={() => setReload((key) => key + 1)} size="sm" type="button" variant="outline">Try again</Button></div>}
		{!error && !acquisition && <div className="detail-loading" role="status">Loading acquisition…</div>}
		{acquisition && <BillingAcquisitionDetails acquisition={acquisition}/>}
	</section>;
}

const acquisitionTabs = [
	['overview', 'Overview'],
	['source', 'Source'],
	['activity', 'Activity'],
] as const;

function BillingAcquisitionDetails({ acquisition }: { acquisition: AdminBillingAcquisitionDetail }) {
	const { fromHere } = useAdminNavigation();
	const { hash, search, state } = useLocation();
	const requestedTab = new URLSearchParams(search).get('tab');
	const tab = acquisitionTabs.find(([value]) => value === requestedTab)?.[0] ?? 'overview';

	useEffect(() => {
		if (tab !== 'overview' || hash !== '#issued-license') return;
		const license = document.getElementById('issued-license');
		license?.focus({ preventScroll: true });
		license?.scrollIntoView({ block: 'center' });
	}, [tab, hash]);

	return <>
		<header className="detail-heading billing-profile-heading">
			<div className="detail-mark"><ShoppingBag aria-hidden="true" size={22}/></div>
			<div>
				<h1 id="page-title">{acquisition.gameTitle}</h1>
				<p className="page-description"><Link className="billing-secondary-link" state={fromHere} to={`/users/${acquisition.userId}`}>{acquisition.userName || acquisition.userEmail}</Link>
					{acquisition.userName && acquisition.userName !== acquisition.userEmail && ` · ${acquisition.userEmail}`}
				</p>
			</div>
			<div className="billing-heading-actions">
				<BillingStatus value={acquisition.mechanism}/>
				<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} state={state} to="?tab=overview#issued-license"><KeyRound aria-hidden="true" size={14}/> View issued license</Link>
			</div>
		</header>
		<nav aria-label="Billing acquisition workspace" className="billing-workspace-tabs">
			{acquisitionTabs.map(([value, label]) => <Link key={value} aria-current={tab === value ? 'page' : undefined} state={state} to={`?tab=${value}`}>{label}</Link>)}
		</nav>
		{tab === 'overview' && <div className="billing-detail-columns">
			<section className="detail-section" aria-labelledby="billing-acquisition-title">
				<h2 id="billing-acquisition-title">Acquisition</h2>
				<dl className="detail-grid">
					<div><dt>Recorded</dt><dd><BillingDate value={acquisition.createdAt} withTime/></dd></div>
					<div><dt>{acquisition.mechanism === 'complimentary' ? 'List price' : 'Recorded price'}</dt>
						<dd className="billing-money">{formatPrice(acquisition.price.currency, acquisition.price.minorUnitAmount)}</dd></div>
					<div><dt>Game version</dt><dd>{acquisition.publisherVersion ?? 'Unknown'}{gameVersionSupportSuffix(acquisition)}
						{acquisition.language ? ` · ${acquisition.language}` : ''}{acquisition.courseType ? ` · ${acquisition.courseType.replaceAll('-', ' ')}` : ''}
					</dd></div>
					<div><dt>Assignment</dt><dd className="billing-cell">
						{acquisition.sectionGameListingId ? <Link state={fromHere} to={`/section-game-listings/${acquisition.sectionGameListingId}`}>{acquisition.sectionName ?? 'Section assignment'}</Link>
							: acquisition.gameId && acquisition.publicListingId ? <Link state={fromHere} to={`/games/${acquisition.gameId}?tab=availability&kind=public#public-listing-${acquisition.publicListingId}`}>Public listing</Link>
								: 'Public listing'}
						{acquisition.institutionName && <small>{acquisition.institutionName}</small>}
					</dd></div>
				</dl>
			</section>
			<section aria-labelledby="issued-license-heading" className={`detail-section billing-license-panel${hash === '#issued-license' ? ' is-targeted' : ''}`} id="issued-license" tabIndex={-1}>
				<div className="admin-panel-heading">
					<h2 id="issued-license-heading"><KeyRound aria-hidden="true" size={16}/> Issued license</h2><BillingStatus value={acquisition.license.status}/>
				</div>
				<dl className="detail-grid">
					<div><dt>Starts</dt><dd><BillingDate value={acquisition.license.startAt} withTime/></dd></div>
					<div><dt>Ends</dt><dd><BillingDate value={acquisition.license.endAt} withTime/></dd></div>
				</dl>
			</section>
		</div>}
		{tab === 'source' && <BillingAcquisitionSource acquisition={acquisition}/>}
		{tab === 'activity' && <section aria-labelledby="billing-acquisition-activity">
			<div className="education-list-heading"><h2 id="billing-acquisition-activity">Acquisition activity</h2></div>
			<div className="table-frame">
				{acquisition.eventList.length > 0 ? <ol className="acquisition-event-list">{acquisition.eventList.map((event) => <li key={event.id}>
					<div className="acquisition-event-heading"><strong>{event.eventType.replaceAll('_', ' ')}</strong><BillingDate value={event.createdAt} withTime/></div>
					<p>{event.actorName ?? event.actorType}</p>
					{event.reason && <p className="acquisition-event-reason">{event.reason}</p>}
					{event.providerReference && <small>Provider reference <code>{event.providerReference}</code></small>}
					{event.correlationId && <small>Correlation ID <code>{event.correlationId}</code></small>}
				</li>)}</ol> : <div className="empty-state"><div className="empty-mark"><History aria-hidden="true" size={20}/></div><strong>No acquisition events recorded</strong></div>}
			</div>
		</section>}
	</>;
}

function BillingAcquisitionSource({ acquisition }: { acquisition: AdminBillingAcquisitionDetail }) {
	const { fromHere } = useAdminNavigation();
	const { paymentAttempt, codeRedemption } = acquisition;

	return <section className="detail-section billing-source-panel" aria-labelledby="billing-source-title">
		<h2 id="billing-source-title">{paymentAttempt ? 'Payment attempt' : codeRedemption ? 'Code redemption' : 'Acquisition source'}</h2>
		{paymentAttempt ? <dl className="detail-grid">
			<div><dt>Status</dt><dd><BillingStatus value={paymentAttempt.status}/></dd></div>
			<div><dt>Fulfilled</dt><dd><BillingDate value={paymentAttempt.fulfilledAt} withTime/></dd></div>
			<div><dt>Attempt ID</dt><dd><Link state={fromHere} to={`/billing/payment-attempts/${paymentAttempt.id}`}><code>{paymentAttempt.id}</code></Link></dd></div>
			<div><dt>Checkout session</dt><dd><code>{paymentAttempt.stripeCheckoutSessionId ?? 'Unavailable'}</code></dd></div>
			<div><dt>Payment intent</dt><dd><code>{paymentAttempt.stripePaymentIntentId ?? 'Unavailable'}</code></dd></div>
		</dl> : codeRedemption ? <dl className="detail-grid">
			<div><dt>Acquisition code</dt><dd><Link state={fromHere} to={`/acquisition-codes/${codeRedemption.codeId}`}>{codeRedemption.codeMask}</Link></dd></div>
			<div><dt>Redeemed</dt><dd><BillingDate value={codeRedemption.redeemedAt} withTime/></dd></div>
			<div><dt>Code expiry</dt><dd><BillingDate value={codeRedemption.expiresAt} withTime/></dd></div>
		</dl> : <p className="billing-caption">No direct source record is available for this acquisition.</p>}
	</section>;
}

export function PaymentAttemptDetailPage() {
	const { id = '' } = useParams();
	const { back, fromHere } = useAdminNavigation();
	const [attempt, setAttempt] = useState<AdminBillingPaymentDetail>();
	const [error, setError] = useState<string>();
	const [reload, setReload] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setError(undefined);
		setAttempt(undefined);
		void getAdminPaymentAttempt(id, controller.signal)
			.then((result) => { if (!controller.signal.aborted) setAttempt(result); })
			.catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); });
		return () => controller.abort();
	}, [id, reload]);

	return <section className="page-content billing-admin-page" aria-labelledby="page-title">
		<Link className="back-link" state={back?.state} to={back?.path ?? '/billing?tab=payment-attempts'}>
			<ArrowLeft aria-hidden="true" size={15}/> {back?.path.includes('tab=orders') ? 'Back to orders' : back?.path.startsWith('/billing/acquisitions/') ? 'Back to acquisition' : 'Back to payments'}
		</Link>
		{!attempt && <h1 className="sr-only" id="page-title">Payment attempt</h1>}
		<AdminListStatus loading={!attempt && !error} label="payment attempt" error={error} onRetry={() => setReload((value) => value + 1)}/>
		{attempt && <>
			<header className="detail-heading billing-profile-heading">
				<div className="detail-mark"><CreditCard aria-hidden="true" size={22}/></div>
				<div><h1 id="page-title">{attempt.gameTitle}</h1><p className="page-description">Payment attempt</p></div>
				<BillingStatus value={attempt.status}/>
			</header>
			<section className="detail-section" aria-labelledby="payment-details-title">
				<h2 id="payment-details-title">Payment details</h2>
				<dl className="detail-grid">
					<div><dt>User</dt><dd><Link state={fromHere} to={`/users/${attempt.userId}`}>{attempt.userName}</Link></dd></div>
					<div><dt>Amount</dt><dd>{formatPrice(attempt.price.currency, attempt.price.minorUnitAmount)}</dd></div>
					<div><dt>Recorded</dt><dd><BillingDate value={attempt.createdAt} withTime/></dd></div>
					{attempt.fulfilledAt && <div><dt>Fulfilled</dt><dd><BillingDate value={attempt.fulfilledAt} withTime/></dd></div>}
					{attempt.fulfillmentFailureMessage && <div><dt>Fulfillment issue</dt><dd>{attempt.fulfillmentFailureMessage}</dd></div>}
					<div><dt>License terms</dt><dd>{formatLicenseTerms(attempt)}</dd></div>
					{attempt.acquisitionId && <div><dt>Acquisition</dt><dd><Link state={fromHere} to={`/billing/acquisitions/${attempt.acquisitionId}`}>View issued license</Link></dd></div>}
					{attempt.sectionGameListingId && <div><dt>Source</dt><dd><Link state={fromHere} to={`/section-game-listings/${attempt.sectionGameListingId}`}>Section listing</Link></dd></div>}
					{attempt.gameId && attempt.publicListingId && <div><dt>Source</dt><dd><Link state={fromHere} to={`/games/${attempt.gameId}?tab=availability&kind=public#public-listing-${attempt.publicListingId}`}>Public listing</Link></dd></div>}
				</dl>
			</section>
			<section className="detail-section" aria-labelledby="payment-reference-title">
				<h2 id="payment-reference-title">References</h2>
				<dl className="detail-grid">
					<div><dt>Payment attempt ID</dt><dd>{attempt.id}</dd></div>
					{attempt.stripeCheckoutSessionId && <div><dt>Checkout session</dt><dd>{attempt.stripeCheckoutSessionId}</dd></div>}
					{attempt.stripePaymentIntentId && <div><dt>Payment intent</dt><dd>{attempt.stripePaymentIntentId}</dd></div>}
				</dl>
			</section>
		</>}
	</section>;
}
