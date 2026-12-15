import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	ChevronLeft,
	ChevronRight,
	RefreshCw,
	Search,
	TicketCheck,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useState
} from 'react';
import { Link, useParams } from 'react-router-dom';

import { ActionConfirmation } from '../../components/action-confirmation';
import { DateField } from '../../components/date-field';
import { FragmentLink } from '../../components/fragment-link';
import {
	type AdminAcquisitionCode,
	createAdminAcquisitionCodes,
	getAdminAcquisitionCode,
	getAdminAcquisitionCodeList,
	getAllAdminSectionGameListings,
	getAllInstitutions,
	getAllSections,
	type Institution,
	revokeAdminAcquisitionCode,
	type Section,
	type SectionGameListing,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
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
	const { params, update, offset } = useAdminFilters();
	const isCreateOpen = params.get('tab') === 'generate';
	const [batchInstitution, setBatchInstitution] = useState('');
	const [batchSection, setBatchSection] = useState('');
	const [sections, setSections] = useState<Section[]>([]);
	const [sectionError, setSectionError] = useState<string>();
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
	const search = params.get('q') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const institutionFilter = params.get('institutionId') ?? '';
	const status = params.get('status') ?? '';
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
		if (!isCreateOpen || !batchSection) return;
		const controller = new AbortController();
		setLoadingOptions(true);
		setOptionError(undefined);
		getAllAdminSectionGameListings(controller.signal, undefined, batchInstitution, batchSection)
			.then((items) => {
				if (controller.signal.aborted) return;
				setSectionGameListingList(items.filter((listing) => listing.designatedPayor === 'institution' && !listing.revisionOf));
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) return;
				setOptionError(requestError instanceof Error ? requestError.message : 'Section games could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingOptions(false);
			});

		return () => controller.abort();
	}, [batchInstitution, batchSection, isCreateOpen]);

	useEffect(() => {
		setSections([]);
		setSectionError(undefined);
		if (!isCreateOpen || !batchInstitution) return;
		const controller = new AbortController();
		getAllSections(controller.signal, batchInstitution).then((value) => {
			if (!controller.signal.aborted) setSections(value);
		}).catch((requestError: Error) => {
			if (!controller.signal.aborted) setSectionError(requestError.message);
		});
		return () => controller.abort();
	}, [batchInstitution, isCreateOpen]);

	useEffect(() => {
		if (isCreateOpen) return;
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getAdminAcquisitionCodeList(debouncedSearch, offset, institutionFilter, controller.signal, status)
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
	}, [institutionFilter, offset, reloadKey, isCreateOpen, isSearchPending, debouncedSearch, status]);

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
			update({ tab: '', offset: '' });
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

					<Button className="refresh-button" onClick={() => setReloadKey((key) => key + 1)} size="sm" type="button" variant="outline">
						<RefreshCw size={15}/> Refresh
					</Button>
				</div>
			</div>
			<div aria-label="Acquisition code workspace" className="billing-tabs" role="group">
				<button aria-pressed={!isCreateOpen} onClick={() => update({ tab: '' })} type="button">Audit redemptions</button>
				<button aria-pressed={isCreateOpen} onClick={() => update({ tab: 'generate' })} type="button">Generate batch</button>
			</div>
			{isCreateOpen && <form className="institution-form acquisition-code-form" onSubmit={handleCreate}>
				<div className="institution-form-fields">
					<label>Institution<select aria-label="Batch institution" onChange={(event) => {
						setBatchInstitution(event.target.value);
						setSections([]);
						setSectionGameListingList([]);
						setBatchSection('');
						setSectionGameListingId('');
					}} required value={batchInstitution}>
						<option value="">Select an institution</option>
						{institutionList.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
					</select></label>
					<label>Section<select aria-label="Batch section" disabled={!sections.length} onChange={(event) => {
						setBatchSection(event.target.value);
						setSectionGameListingId('');
						setSectionGameListingList([]);
						setLoadingOptions(true);
					}} required value={batchSection}>
						<option value="">Select a section</option>
						{sections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
					</select></label>
					<label>Assignment<select aria-label="Batch assignment" disabled={!batchSection || isLoadingOptions || sectionGameListingList.length === 0} onChange={(event) => setSectionGameListingId(event.target.value)} required value={sectionGameListingId}>
						<option disabled value="">{batchSection && isLoadingOptions ? 'Loading section games...' : 'Select an assignment'}</option>
						{sectionGameListingList.map((sectionGameListing) => <option key={sectionGameListing.id} value={sectionGameListing.id}>{sectionGameListing.institution.name} · {sectionGameListing.sectionName} · {sectionGameListing.gameTitle} · Version {sectionGameListing.publisherVersion}{gameVersionSupportSuffix(sectionGameListing)} · {sectionGameListing.language}</option>)}
					</select></label>
					<label>Number of codes<input max={500} min={1} onChange={(event) => setQuantity(event.target.value)} required type="number" value={quantity}/></label>
					<DateField label="Valid through" value={expiresAt} onChange={setExpiresAt} type="date" min={toDateInput(new Date())} required endDate/>
				</div>
				<p className="game-empty-note">The listing menu shows institution-paid assignments only.</p>
				{(institutionError || sectionError) && <p role="alert">{institutionError || sectionError}</p>}
				{batchSection && optionError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{optionError}</div>}
				{batchSection && !isLoadingOptions && !optionError && sectionGameListingList.length === 0 && <p className="game-empty-note">Create an institution-funded section game assignment before generating codes.</p>}
				{createError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{createError}</div>}
				<div className="institution-form-actions">
					<Button disabled={isSaving || isLoadingOptions || !!optionError || !sectionGameListingId} size="sm" type="submit"><TicketCheck size={14}/>{isSaving ? 'Generating...' : 'Generate codes'}</Button>
				</div>
			</form>}
			{generatedCodeList.length > 0 && <GeneratedAcquisitionCodes codeList={generatedCodeList} key={generatedCodeList[0]}/>}
			{!isCreateOpen && <>
				<div className="table-toolbar">
					<label className="search-field">
						<Search aria-hidden="true" size={17}/>
						<input aria-label="Search acquisition codes" onChange={(event) => {
							update({ q: event.target.value, offset: '' }, true);
						}} placeholder="Search codes or games" value={search}/>
					</label>
					<label className="status-filter"><span>Institution</span><select aria-label="Filter acquisition codes by institution" onChange={(event) => {
						update({ institutionId: event.target.value, offset: '' });
					}} value={institutionFilter}>
						<option value="">All institutions</option>
						{institutionList.map((institution) => <option key={institution.id} value={institution.id}>{institution.name}</option>)}
					</select></label>
					<label className="status-filter">Status<select aria-label="Filter code status" onChange={(event) => update({ status: event.target.value, offset: '' })} value={status}>
						<option value="">All statuses</option><option value="active">Active</option><option value="expired">Expired</option><option value="revoked">Revoked</option>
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
						<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
						<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
					</div>
				</div>
			</>}
		</section>
	);
}

function AcquisitionCodeRow({ code }: { code: AdminAcquisitionCode }) {
	const { fromHere } = useAdminNavigation();
	const gameVersion = [code.publisherVersion && `Version ${code.publisherVersion}${gameVersionSupportSuffix(code)}`, code.language, code.courseType?.replaceAll('-', ' ')].filter(Boolean).join(' · ');
	const terms = code.designatedPayor
		? `${code.designatedPayor} pays · ${formatLicenseTerms(code)} · ${formatPrice(code.price)}`
		: 'Legacy code · terms unavailable';

	return (
		<div className="institution-row billing-row billing-code-row acquisition-code-row">
			<div className="institution-name-cell billing-user"><div><strong><Link className="acquisition-code-link" state={fromHere} to={`/acquisition-codes/${code.id}`}>{code.code}</Link></strong><span>Expires {formatDate(code.expiresAt)}</span></div></div>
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
	const { back, fromHere } = useAdminNavigation();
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

	const [reviewRevoke, setReviewRevoke] = useState(false);
	const [revokeNotice, setRevokeNotice] = useState<string>();
	const revocationEvent = code?.eventList.find(({ eventType }) => eventType === 'code_revoked');

	async function handleRevoke() {
		setReviewRevoke(false);
		setRevoking(true);
		setRevokeError(undefined);
		try {
			await revokeAdminAcquisitionCode(id, revokeReason);
			setCode((current) => current ? { ...current, status: 'revoked' } : current);
			setRevokeReason('');
			setRevokeNotice('Code revoked.');
			try {
				setCode(await getAdminAcquisitionCode(id));
			} catch {
				setRevokeNotice('Code revoked. Reload to see the updated activity.');
			}
		} catch (requestError: unknown) {
			setRevokeError(requestError instanceof Error ? requestError.message : 'Acquisition code could not be revoked.');
		} finally {
			setRevoking(false);
		}
	}

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state} to={back?.path ?? '/acquisition-codes'}><ArrowLeft size={15}/> Back</Link>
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
						<div><dt>Game</dt><dd>{code.sectionGameListingId ? <Link state={fromHere} to={`/section-game-listings/${code.sectionGameListingId}`}>{code.gameTitle ?? 'View assignment'}</Link> : code.gameTitle ?? 'Unavailable'}</dd></div>
						<div><dt>Code status</dt><dd>{code.status}</dd></div>
						<div><dt>Issued</dt><dd>{formatDate(code.createdAt)}</dd></div>
						<div><dt>Valid through</dt><dd>{formatDate(code.expiresAt)}</dd></div>
						<div><dt>License duration</dt><dd>{formatLicenseTerms(code)}</dd></div>
						<div><dt>Listing price</dt><dd>{formatPrice(code.price)}</dd></div>
					</dl>
				</section>
				{revokeNotice && <p ref={(node) => node?.focus()} role="status" tabIndex={-1}>{revokeNotice} {revocationEvent && <FragmentLink targetId={`code-event-${revocationEvent.id}`}>View code activity</FragmentLink>}</p>}
				{reviewRevoke && <ActionConfirmation label="Revoke code" onCancel={() => setReviewRevoke(false)} onConfirm={() => void handleRevoke()}>
					<p>Revoke <strong>{code.code}</strong>{code.gameTitle ? ` for ${code.gameTitle}` : ''}. Future redemptions will be blocked. Existing licenses keep their current terms.</p>
					<p>Reason: {revokeReason.trim()}</p>
				</ActionConfirmation>}

				{code.status === 'active' && <section className="detail-section acquisition-code-revoke-section">
					<h2>Revoke code</h2>
					<p>Future redemptions will be blocked. Licenses already issued remain active.</p>
					<form className="acquisition-code-revoke-form" onSubmit={(event) => { event.preventDefault(); setReviewRevoke(true); }}>
						<label htmlFor="revoke-reason">Reason</label>
						<textarea id="revoke-reason" maxLength={1000} onChange={(event) => setRevokeReason(event.target.value)} required rows={3} value={revokeReason}/>
						{revokeError && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{revokeError}</div>}
						<Button disabled={isRevoking || !revokeReason.trim()} size="sm" type="submit" variant="outline">{isRevoking ? 'Revoking...' : 'Review revocation'}</Button>
					</form>
				</section>}
				<section className="detail-section">
					<h2>Users who acquired this code ({code.redemptionList.length})</h2>
					{code.redemptionList.length > 0
						? <ul className="related-record-list acquisition-code-redemption-list">{code.redemptionList.map((redemption) => <li key={redemption.id}><div><Link state={fromHere} to={`/users/${redemption.userId}?tab=access`}>{redemption.userName}</Link><small>{redemption.userEmail}</small></div><time dateTime={redemption.redeemedAt}>{formatDate(redemption.redeemedAt)}</time></li>)}</ul>
						: <p>No users have acquired access with this code.</p>}
				</section>
				<section className="detail-section">
					<h2 id="code-activity">Code activity</h2>
					{code.eventList.length > 0 ? <ol className="acquisition-event-list">{code.eventList.map((event) => <li id={`code-event-${event.id}`} key={event.id} tabIndex={-1}>
						<div className="acquisition-event-heading"><strong>{event.eventType.replaceAll('_', ' ')}</strong><time dateTime={event.createdAt}>{formatDate(event.createdAt)}</time></div>
						<p>{event.actorName ?? event.actorType}{event.reason ? ` · ${event.reason}` : ''}</p>
					</li>)}</ol> : <p>No code events recorded.</p>}
				</section>
			</>}
		</section>
	);
}