import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	ChevronLeft,
	ChevronRight,
	Plus,
	RefreshCw,
	Search,
	TicketCheck,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';
import { Link, useParams } from 'react-router-dom';

import {
	type AdminAcquisitionCode,
	createAdminAcquisitionCodes,
	getAdminAcquisitionCode,
	getAdminAcquisitionCodeList,
	getAllAdminSectionGameListings,
	getAllInstitutions,
	type Institution,
	revokeAdminAcquisitionCode,
	type SectionGameListing,
} from '../../lib/admin-api';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import {
	GeneratedAcquisitionCodes,
	getDefaultExpiryDate,
	toDateInput
} from './acquisition-code-generation';

const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function formatDate(value?: string): string {
	return value ? dateFormat.format(new Date(value)) : 'Unknown';
}

function formatPrice(price?: { currency: string; minorUnitAmount: number }): string {
	if (!price) {
		return 'Unavailable';
	}

	return new Intl.NumberFormat(undefined, {
		currency: price.currency,
		style: 'currency',
	}).format(price.minorUnitAmount / 100);
}

export function AcquisitionCodeListPage() {
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [sectionGameListingList, setSectionGameListingList] = useState<SectionGameListing[]>([]);
	const [institutionList, setInstitutionList] = useState<Institution[]>([]);
	const [isLoadingOptions, setLoadingOptions] = useState(true);
	const [optionError, setOptionError] = useState<string>();
	const [institutionError, setInstitutionError] = useState<string>();
	const [sectionGameListingId, setSectionGameListingId] = useState('');
	const [quantity, setQuantity] = useState('10');
	const [expiresAt, setExpiresAt] = useState(getDefaultExpiryDate);
	const [isSaving, setSaving] = useState(false);
	const [createError, setCreateError] = useState<string>();
	const [generatedCodeList, setGeneratedCodeList] = useState<string[]>([]);
	const [search, setSearch] = useState('');
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [institutionFilter, setInstitutionFilter] = useState('');
	const [offset, setOffset] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<{ acquisitionCodeList: AdminAcquisitionCode[]; totalItemCount: number }>();
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		const controller = new AbortController();
		getAllInstitutions(controller.signal)
			.then((items) => {
				if (!controller.signal.aborted) setInstitutionList(items);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setInstitutionError(requestError instanceof Error ? requestError.message : 'Institutions could not be loaded.');
			});

		return () => controller.abort();
	}, []);

	useEffect(() => {
		if (!isCreateOpen) return;
		const controller = new AbortController();
		setLoadingOptions(true);
		setOptionError(undefined);
		getAllAdminSectionGameListings(controller.signal)
			.then((items) => {
				if (controller.signal.aborted) return;
				setSectionGameListingList(items.filter((listing) => listing.designatedPayor === 'institution'));
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setOptionError(requestError instanceof Error ? requestError.message : 'Section games could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingOptions(false);
			});

		return () => controller.abort();
	}, [isCreateOpen]);

	useEffect(() => {
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminAcquisitionCodeList(debouncedSearch, offset, institutionFilter, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Acquisition codes could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [institutionFilter, offset, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	async function handleCreate(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSaving(true);
		setCreateError(undefined);
		try {
			const expiry = new Date(`${expiresAt}T23:59:59.999`);
			const response = await createAdminAcquisitionCodes({
				sectionGameListingId,
				expiresAt: expiry.toISOString(),
				quantity: Number(quantity),
			});
			setGeneratedCodeList(response.codeList);
			setCreateOpen(false);
			setOffset(0);
			setReloadKey((key) => key + 1);
		} catch (requestError: unknown) {
			setCreateError(requestError instanceof Error ? requestError.message : 'Acquisition codes could not be created.');
		} finally {
			setSaving(false);
		}
	}

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Education</p>
					<h1 id="page-title">Acquisition codes</h1>
					<p className="page-description">Generate institution-funded access codes and review their redemptions.</p>
				</div>
				<div className="institution-heading-actions">
					<Button className="refresh-button" onClick={() => setCreateOpen((open) => !open)} size="sm" type="button" variant={isCreateOpen ? 'outline' : 'default'}>
						{isCreateOpen ? <X size={15}/> : <Plus size={15}/>} {isCreateOpen ? 'Cancel' : 'Generate codes'}
					</Button>
					<Button className="refresh-button" onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline">
						<RefreshCw size={15}/> Refresh
					</Button>
				</div>
			</div>
			{isCreateOpen && <form className="institution-form acquisition-code-form" onSubmit={handleCreate}>
				<div className="institution-form-fields">
					<label>Section game<select disabled={isLoadingOptions || sectionGameListingList.length === 0} onChange={(event) => setSectionGameListingId(event.target.value)} required value={sectionGameListingId}>
						<option disabled value="">{isLoadingOptions ? 'Loading section games...' : 'Select an assignment'}</option>
						{sectionGameListingList.map((sectionGameListing) => <option key={sectionGameListing.id} value={sectionGameListing.id}>{sectionGameListing.institution.name} · {sectionGameListing.sectionName} · {sectionGameListing.gameTitle} · Version {sectionGameListing.publisherVersion}{gameVersionSupportSuffix(sectionGameListing)} · {sectionGameListing.language}</option>)}
					</select></label>
					<label>Number of codes<input max={500} min={1} onChange={(event) => setQuantity(event.target.value)} required type="number" value={quantity}/></label>
					<label>Valid through<input min={toDateInput(new Date())} onChange={(event) => setExpiresAt(event.target.value)} required type="date" value={expiresAt}/></label>
				</div>
				{optionError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{optionError}</div>}
				{!isLoadingOptions && !optionError && sectionGameListingList.length === 0 && <p className="game-empty-note">Create an institution-funded section game assignment before generating codes.</p>}
				{createError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{createError}</div>}
				<div className="institution-form-actions">
					<Button disabled={isSaving || isLoadingOptions || !!optionError || sectionGameListingList.length === 0} size="sm" type="submit"><TicketCheck size={14}/>{isSaving ? 'Generating...' : 'Generate codes'}</Button>
				</div>
			</form>}
			{generatedCodeList.length > 0 && <GeneratedAcquisitionCodes codeList={generatedCodeList} key={generatedCodeList[0]}/>}
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search acquisition codes" onChange={(event) => {
						setSearch(event.target.value);
						setOffset(0);
					}} placeholder="Search codes or games" value={search}/>
				</label>
				<label className="status-filter"><span>Institution</span><select aria-label="Filter acquisition codes by institution" onChange={(event) => {
					setInstitutionFilter(event.target.value);
					setOffset(0);
				}} value={institutionFilter}>
					<option value="">All institutions</option>
					{institutionList.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}</option>)}
				</select></label>
			</div>
			{institutionError && <p className="filter-context" role="status">{institutionError}</p>}
			<div className="table-frame acquisition-code-table-frame">
				<div className="institution-table-header billing-table-header acquisition-code-table-header"><span>Code</span><span>Section / institution</span><span>Game</span><span>Status and terms</span><span>Issued / acquired</span></div>
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey((key) => key + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading acquisition codes" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.acquisitionCodeList.length === 0 && <div className="empty-state"><div className="empty-mark"><TicketCheck size={20}/></div><strong>No acquisition codes found</strong><p>Generate a code batch or adjust your search.</p></div>}
				{!isLoading && !error && result && result.acquisitionCodeList.length > 0 && <div className="institution-rows">{result.acquisitionCodeList.map((code) => <AcquisitionCodeRow code={code} key={code.id}/>)}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No codes' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => setOffset(Math.max(0, offset - pageSize))} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => setOffset(offset + pageSize)} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
		</section>
	);
}

function AcquisitionCodeRow({ code }: { code: AdminAcquisitionCode }) {
	const gameVersion = [code.publisherVersion && `Version ${code.publisherVersion}${gameVersionSupportSuffix(code)}`, code.language, code.courseType?.replaceAll('-', ' ')].filter(Boolean).join(' · ');
	const terms = code.designatedPayor
		? `${code.designatedPayor} pays · ${formatLicenseTerms(code)} · ${formatPrice(code.price)}`
		: 'Legacy code · terms unavailable';

	return (
		<div className="institution-row billing-row billing-code-row acquisition-code-row">
			<div className="institution-name-cell billing-user"><div><strong><Link className="acquisition-code-link" to={`/acquisition-codes/${code.id}`}>{code.code}</Link></strong><span>Expires {formatDate(code.expiresAt)}</span></div></div>
			<div className="acquisition-code-section"><strong>{code.sectionName ?? 'Unassigned section'}</strong><small>{code.institutionName ?? 'Institution unavailable'}</small></div>
			<strong className="billing-game">{code.gameTitle ?? 'Section game unavailable'}{gameVersion && <small>{gameVersion}</small>}</strong>
			<div className="billing-detail"><span className={`billing-state billing-state-${code.status}`}>{code.status}</span><small>{terms}</small></div>
			<div className="billing-created">
				<time dateTime={code.createdAt}>Issued {formatDate(code.createdAt)}</time>
				<span>{code.redemptionList.length} {code.redemptionList.length === 1 ? 'user acquired' : 'users acquired'}</span>
			</div>
		</div>
	);
}

export function AcquisitionCodeDetailPage() {
	const { id = '' } = useParams();
	const [code, setCode] = useState<AdminAcquisitionCode>();
	const [error, setError] = useState<string>();
	const [revokeReason, setRevokeReason] = useState('');
	const [revokeError, setRevokeError] = useState<string>();
	const [isRevoking, setRevoking] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		setCode(undefined);
		setError(undefined);
		getAdminAcquisitionCode(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setCode(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Acquisition code could not be loaded.');
			});

		return () => controller.abort();
	}, [id]);

	async function handleRevoke(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setRevoking(true);
		setRevokeError(undefined);
		try {
			await revokeAdminAcquisitionCode(id, revokeReason);
			setCode((current) => current ? { ...current, revokedAt: new Date().toISOString(), status: 'revoked' } : current);
			setRevokeReason('');
		} catch (requestError: unknown) {
			setRevokeError(requestError instanceof Error ? requestError.message : 'Acquisition code could not be revoked.');
		} finally {
			setRevoking(false);
		}
	}

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" to="/acquisition-codes"><ArrowLeft size={15}/> Acquisition codes</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !code && <div className="detail-loading" role="status">Loading acquisition code...</div>}
			{code && <>
				<div className="detail-heading">
					<div className="detail-mark"><TicketCheck size={22}/></div>
					<div>
						<p className="eyebrow">Education / Acquisition codes</p>
						<h1 id="page-title">{code.code}</h1>
						<p className="page-description">{code.gameTitle ?? 'Legacy acquisition code'}{code.publisherVersion ? ` · Version ${code.publisherVersion}${gameVersionSupportSuffix(code)}` : ''}{code.language ? ` · ${code.language}` : ''}{code.courseType ? ` · ${code.courseType.replaceAll('-', ' ')}` : ''}</p>
					</div>
					<span className={`billing-state billing-state-${code.status}`}>{code.status}</span>
				</div>
				<section className="detail-section">
					<h2>Code details</h2>
					<dl className="detail-grid">
						<div><dt>Institution</dt><dd>{code.institutionId && code.institutionName ? <Link to={`/institutions/${code.institutionId}`}>{code.institutionName}</Link> : 'Unavailable for legacy code'}</dd></div>
						<div><dt>Section</dt><dd>{code.sectionId && code.sectionName ? <Link to={`/sections/${code.sectionId}`}>{code.sectionName}</Link> : 'Unavailable for legacy code'}</dd></div>
						<div><dt>Game</dt><dd>{code.gameTitle ?? 'Unavailable'}</dd></div>
						<div><dt>Code status</dt><dd>{code.status}</dd></div>
						<div><dt>Issued</dt><dd>{formatDate(code.createdAt)}</dd></div>
						<div><dt>Valid through</dt><dd>{formatDate(code.expiresAt)}</dd></div>
						<div><dt>License duration</dt><dd>{formatLicenseTerms(code)}</dd></div>
						<div><dt>Listing price</dt><dd>{formatPrice(code.price)}</dd></div>
					</dl>
				</section>
				{code.status === 'active' && <section className="detail-section acquisition-code-revoke-section">
					<h2>Revoke code</h2>
					<p>Future redemptions will be blocked. Licenses already issued remain active.</p>
					<form className="acquisition-code-revoke-form" onSubmit={handleRevoke}>
						<label htmlFor="revoke-reason">Reason</label>
						<textarea id="revoke-reason" maxLength={1000} onChange={(event) => setRevokeReason(event.target.value)} required rows={3} value={revokeReason}/>
						{revokeError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{revokeError}</div>}
						<Button disabled={isRevoking || !revokeReason.trim()} size="sm" type="submit" variant="outline">{isRevoking ? 'Revoking...' : 'Revoke code'}</Button>
					</form>
				</section>}
				<section className="detail-section">
					<h2>Users who acquired this code ({code.redemptionList.length})</h2>
					{code.redemptionList.length > 0
						? <ul className="related-record-list acquisition-code-redemption-list">{code.redemptionList.map((redemption) => <li key={redemption.id}><div><strong>{redemption.userName}</strong><small>{redemption.userEmail}</small></div><time dateTime={redemption.redeemedAt}>{formatDate(redemption.redeemedAt)}</time></li>)}</ul>
						: <p>No users have acquired access with this code.</p>}
				</section>
				<section className="detail-section">
					<h2>Code activity</h2>
					{code.eventList.length > 0 ? <ol className="acquisition-event-list">{code.eventList.map((event) => <li key={event.id}>
						<div className="acquisition-event-heading"><strong>{event.eventType.replaceAll('_', ' ')}</strong><time dateTime={event.createdAt}>{formatDate(event.createdAt)}</time></div>
						<p>{event.actorName ?? event.actorType}{event.reason ? ` · ${event.reason}` : ''}</p>
					</li>)}</ol> : <p>No code events recorded.</p>}
				</section>
			</>}
		</section>
	);
}