import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Gamepad2,
	Pencil,
	Plus,
	RefreshCw,
	Search,
	X,
} from 'lucide-react';
import {
	type FormEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState
} from 'react';
import {
	Link,
	useLocation,
	useNavigate,
	useParams,
} from 'react-router-dom';

import { ActionConfirmation } from '../../components/action-confirmation';
import { DateField } from '../../components/date-field';
import {
	type AdminGameListingPrice,
	type AdminGameVersionOption,
	createAdminSectionGameListing,
	type CreateAdminSectionGameListingInput,
	extendAdminSectionGameLicenses,
	getAllAdminGameVersions,
	getAllSections,
	getSectionGameListing,
	getSectionGameListingList,
	type Section,
	type SectionGameListing,
	type SectionGameListingDetail,
	type SectionGameListingListResponse,
	updateAdminSectionGameListing,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { useEducationNavigation } from '../../lib/education-navigation';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { listingFilterOptions } from '../../lib/listing-filters';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { GenerateListingAcquisitionCode } from '../acquisition-codes/acquisition-code-generation';

const pageSize = 10;
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const assignmentDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function listingState(sectionGameListing: SectionGameListing): string {
	const now = Date.now();
	if (!sectionGameListing.publishedAt) {
		return 'unpublished';
	}
	if (Date.parse(sectionGameListing.publishedAt) > now) {
		return 'scheduled';
	}
	if (Date.parse(sectionGameListing.endAt) <= now) {
		return 'expired';
	}
	if (new Date(sectionGameListing.startAt).getTime() > now) {
		return 'scheduled';
	}
	return 'active';
}

function formatDate(value?: string): string {
	return value ? dateTimeFormat.format(new Date(value)) : 'Not published';
}

function formatPrice(price?: { currency: string; minorUnitAmount: number }): string {
	if (!price) {
		return 'No student price';
	}
	return new Intl.NumberFormat(undefined, {
		currency: price.currency,
		style: 'currency',
	}).format(price.minorUnitAmount / 100);
}

function customizationOptionLabel(customization: AdminGameVersionOption['customizationList'][number], index: number): string {
	const publicationDate = customization.publishedAt ? new Date(customization.publishedAt) : undefined;
	const publicationLabel = !publicationDate
		? 'Draft'
		: publicationDate.getTime() > Date.now()
			? `Scheduled ${dateTimeFormat.format(publicationDate)}`
			: `Published ${dateTimeFormat.format(publicationDate)}`;
	const createdLabel = customization.createdAt ? ` · added ${dateTimeFormat.format(new Date(customization.createdAt))}` : '';
	return `Customization ${index + 1} · ${publicationLabel}${createdLabel}`;
}

function sectionCustomizationLabel(sectionGameListing: SectionGameListing): string {
	if (!sectionGameListing.customizationId) {
		return 'Default game configuration';
	}

	const createdLabel = sectionGameListing.customizationCreatedAt
		? ` · added ${dateTimeFormat.format(new Date(sectionGameListing.customizationCreatedAt))}`
		: '';
	if (!sectionGameListing.customizationPublishedAt) {
		return `Draft game customization${createdLabel}`;
	}

	const publishedAt = new Date(sectionGameListing.customizationPublishedAt);
	const statusLabel = publishedAt.getTime() > Date.now()
		? `Scheduled ${dateTimeFormat.format(publishedAt)}`
		: `Published ${dateTimeFormat.format(publishedAt)}`;
	return `Game customization · ${statusLabel}${createdLabel}`;
}

export function SectionGameListingListPage() {
	const { params: searchParams, update, offset } = useAdminFilters();
	const { fromHere } = useAdminNavigation();
	const navigate = useNavigate();
	const institutionId = searchParams.get('institutionId') ?? '';
	const sectionId = searchParams.get('sectionId') ?? '';
	const search = searchParams.get('q') ?? '';
	const listingFilter = searchParams.get('state') ?? '';
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<SectionGameListingListResponse>();
	const [isCreateOpen, setCreateOpen] = useState(false);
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
		getSectionGameListingList(debouncedSearch, offset, institutionId, sectionId, controller.signal, pageSize, undefined, listingFilter)
			.then((value) => {
				if (!controller.signal.aborted) setResult(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Section games could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [sectionId, institutionId, listingFilter, offset, reloadKey, isSearchPending, debouncedSearch]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const firstItem = totalItemCount === 0 ? 0 : offset + 1;
	const lastItem = Math.min(offset + pageSize, totalItemCount);

	const hasFilters = Boolean(search || listingFilter || institutionId || sectionId);

	return (
		<section className="page-content assignment-list-page" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Education</p>
					<h1 id="page-title">Section assignments</h1>
				</div>
				<div className="institution-heading-actions">
					<Button aria-label="Refresh assignments" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)} size="icon" type="button" variant="outline"><RefreshCw size={15}/></Button>
					<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus size={14}/> Add assignment</Button>
				</div>
			</div>
			{isCreateOpen && <Modal title="Create section assignment" className="section-listing-modal" closeLabel="Close assignment editor" onClose={() => setCreateOpen(false)}>
				<SectionGameListingForm
					initialSectionId={sectionId}
					initialGameVersionId=""
					institutionId={institutionId}
					onCancel={() => setCreateOpen(false)}
					onSubmit={async (input) => {
						const listing = await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
						setCreateOpen(false);
						navigate('/section-game-listings/' + listing.id, { state: fromHere });
					}}
				/>
			</Modal>}
			<div className="assignment-list-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field">
						<Search aria-hidden="true" size={17}/>
						<input aria-label="Search assignments" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
							placeholder="Search by game, section, or section code" type="search" value={search}/>
					</label>
					<label className="status-filter">Status<select onChange={(event) => update({ state: event.target.value, offset: '' })} value={listingFilter}>
						{listingFilterOptions.map(([value, name]) => <option key={value} value={value}>{value ? name : 'All statuses'}</option>)}
					</select></label>
					{hasFilters && <Button size="sm" type="button" variant="ghost" onClick={() => update({ q: '', state: '', institutionId: '', sectionId: '', offset: '' })}>Clear filters</Button>}
				</div>
				{(institutionId || sectionId) && <div className="assignment-list-scope">
					{institutionId && <Link to={'/institutions/' + institutionId}>Filtered institution <ExternalLink aria-hidden="true" size={13}/></Link>}
					{sectionId && <Link to={'/sections/' + sectionId}>Filtered section <ExternalLink aria-hidden="true" size={13}/></Link>}
				</div>}
			</div>
			<div className="table-frame">
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey((current) => current + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading assignments" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.sectionGameListingList.length === 0 && <div className="empty-state">
					<div className="empty-mark"><Gamepad2 aria-hidden="true" size={20}/></div>
					<strong>{hasFilters ? 'No matching assignments' : 'No section assignments'}</strong>
					<p>{hasFilters ? 'Try another search or clear the filters.' : 'Add an assignment to make a game available to a section.'}</p>
				</div>}
				{!isLoading && !error && result && result.sectionGameListingList.length > 0 && <>
					<div aria-hidden="true" className="assignment-list-columns"><span>Game</span><span>Section</span><span>Access</span><span>Availability</span></div>
					<ul aria-label="Section assignments" className="assignment-list">
						{result.sectionGameListingList.map((listing) => <SectionGameListingRow sectionGameListing={listing} key={listing.id}/>)}
					</ul>
				</>}
			</div>
			{(totalItemCount > 0 || offset > 0) && <div className="table-pagination">
				<span>{firstItem > lastItem ? 'No assignments on this page' : 'Showing ' + firstItem + '–' + lastItem + ' of ' + totalItemCount}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>}
		</section>
	);
}

type SectionGameListingFormInput = Omit<CreateAdminSectionGameListingInput, 'customizationId' | 'includedLicenseQuantity' | 'price' | 'includedLicensePrice' | 'additionalLicensePrice' | 'licenseDurationDays' | 'licenseEndAt' | 'publishedAt'> & {
	customizationId?: string | null;
	includedLicenseQuantity?: number | null;
	price?: AdminGameListingPrice | null;
	includedLicensePrice?: AdminGameListingPrice | null;
	additionalLicensePrice?: AdminGameListingPrice | null;
	licenseDurationDays?: number | null;
	licenseEndAt?: string | null;
	publishedAt?: string | null;
};

export function toCreateSectionGameListingInput(input: SectionGameListingFormInput): CreateAdminSectionGameListingInput {
	const { customizationId, includedLicenseQuantity, price, includedLicensePrice, additionalLicensePrice, licenseDurationDays, licenseEndAt, publishedAt, ...fields } = input;
	return {
		...fields,
		...(customizationId ? { customizationId } : {}),
		...(typeof includedLicenseQuantity === 'number' ? { includedLicenseQuantity } : {}),
		...(price ? { price } : {}),
		...(includedLicensePrice ? { includedLicensePrice } : {}),
		...(additionalLicensePrice ? { additionalLicensePrice } : {}),
		licenseDurationDays: licenseDurationDays ?? undefined,
		licenseEndAt: licenseEndAt ?? undefined,
		publishedAt: publishedAt ?? undefined,
	};
}

export function SectionGameListingForm({
	existingListing,
	initialTerms = existingListing,
	initialSectionId,
	fixedSection,
	initialGameVersionId,
	gameId,
	institutionId,
	onCancel,
	onSubmit,
}: {
	existingListing?: SectionGameListing;
	initialTerms?: SectionGameListing;
	initialSectionId: string;
	fixedSection?: Section;
	initialGameVersionId: string;
	gameId?: string;
	institutionId: string;
	onCancel: () => void;
	onSubmit: (input: SectionGameListingFormInput) => Promise<void>;
}) {
	const [sectionList, setSectionList] = useState<Section[]>([]);
	const [gameVersionList, setGameVersionList] = useState<AdminGameVersionOption[]>([]);
	const [sectionId, setSectionId] = useState(initialSectionId);
	const [courseId, setCourseId] = useState(initialTerms?.courseId ?? '');
	const [gameVersionId, setGameVersionId] = useState(existingListing?.gameVersionId ?? initialGameVersionId);
	const [designatedPayor, setDesignatedPayor] = useState<SectionGameListing['designatedPayor']>(initialTerms?.designatedPayor ?? 'student');
	const [priceAmount, setPriceAmount] = useState(priceInputValue(initialTerms?.price));
	const [includedLicenseAmount, setIncludedLicenseAmount] = useState(priceInputValue(initialTerms?.includedLicensePrice));
	const [additionalLicenseAmount, setAdditionalLicenseAmount] = useState(priceInputValue(initialTerms?.additionalLicensePrice));
	const isInstitutionPaid = designatedPayor === 'institution';
	const [includedLicenseQuantity, setIncludedLicenseQuantity] = useState(initialTerms?.includedLicenseQuantity == null ? '' : String(initialTerms.includedLicenseQuantity));
	const [licenseMode, setLicenseMode] = useState<'days' | 'fixed' | undefined>(initialTerms ? (initialTerms.licenseEndAt ? 'fixed' : 'days') : undefined);
	const [licenseEndAt, setLicenseEndAt] = useState(() => initialTerms?.licenseEndAt ? toLocalDateTimeInput(new Date(initialTerms.licenseEndAt)) : '');
	const [licenseDurationDays, setLicenseDurationDays] = useState(String(initialTerms?.licenseDurationDays ?? 120));
	const [customizationId, setCustomizationId] = useState(initialTerms?.customizationId ?? '');
	const replacementStart = initialTerms && !existingListing ? new Date(Math.ceil(Math.max(Date.now(), Date.parse(initialTerms.endAt)) / 60_000) * 60_000) : new Date();
	const [startAt, setStartAt] = useState(() => toLocalDateTimeInput(existingListing ? new Date(existingListing.startAt) : replacementStart));
	const [endAt, setEndAt] = useState(() => {
		const date = existingListing ? new Date(existingListing.endAt) : new Date(replacementStart);
		if (!existingListing) {
			date.setDate(date.getDate() + 90);
		}
		return toLocalDateTimeInput(date);
	});
	const [publishedAt, setPublishedAt] = useState(() => existingListing?.publishedAt ? toLocalDateTimeInput(new Date(existingListing.publishedAt)) : '');
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);
	const [isSaving, setSaving] = useState(false);
	const selectedSection = sectionList.find((section) => section.id === sectionId);
	const courseList = selectedSection?.courseList ?? [];
	const selectedCourse = courseList.length === 1 ? courseList[0] : courseList.find((course) => course.id === courseId);
	const selectedGameVersion = gameVersionList.find((version) => version.id === gameVersionId);

	useEffect(() => {
		const controller = new AbortController();
		Promise.all([fixedSection ? Promise.resolve([fixedSection]) : getAllSections(controller.signal, institutionId), getAllAdminGameVersions(controller.signal)])
			.then(([sections, allVersions]) => {
				const gameVersions = gameId ? allVersions.filter((version) => version.gameId === gameId) : allVersions;
				if (controller.signal.aborted) return;
				const availableSections = sections.filter((section) => (section.status === 'active' || section.id === existingListing?.sectionId)
					&& (!institutionId || section.institution.id === institutionId));
				setSectionList(availableSections);
				setGameVersionList(gameVersions);
				setSectionId((current) => availableSections.some((section) => section.id === current)
					? current
					: gameId ? '' : availableSections[0]?.id ?? '');
				setGameVersionId((current) => gameVersions.some((version) => version.id === current)
					? current
					: fixedSection ? '' : gameVersions.find((version) => version.id === initialGameVersionId)?.id ?? gameVersions[0]?.id ?? '');
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Listing options could not be loaded.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});

		return () => controller.abort();
	}, [existingListing?.sectionId, fixedSection, gameId, initialGameVersionId, institutionId]);

	const formTitleRef = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => {
		const opener = document.activeElement;
		const title = formTitleRef.current;
		const form = title?.closest('form');
		title?.focus({ preventScroll: true });
		return () => {
			if (!form?.contains(document.activeElement)) return;
			queueMicrotask(() => {
				if (opener instanceof HTMLElement && opener.isConnected && document.activeElement === document.body) {
					opener.focus();
				}
			});
		};
	}, []);

	const [review, setReview] = useState<(() => Promise<void>)>();
	const publicationLabel = Date.parse(publishedAt) > Date.now() ? 'Schedule listing' : 'Publish listing';

	async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
		event.preventDefault();
		setError(undefined);
		if (new Date(endAt).getTime() <= new Date(startAt).getTime()) {
			setError('Listing end date must be after its start date.');
			return;
		}

		if (!licenseMode) {
			setError('Choose how the license expires.');
			return;
		}
		if (licenseMode === 'fixed' && (licenseEndAt <= startAt || (publishedAt && licenseEndAt <= publishedAt))) {
			setError('The license end date must be after the listing start and publication dates.');
			return;
		}

		const save = async () => {
			setReview(undefined);
			setSaving(true);
			try {
				await onSubmit({
					sectionId,
					courseId: selectedCourse?.id,
					customizationId: customizationId.trim() || (existingListing ? null : undefined),
					designatedPayor,
					endAt: toSavedDate(endAt, existingListing?.endAt),
					gameVersionId,
					includedLicenseQuantity: isInstitutionPaid ? Number(includedLicenseQuantity) : existingListing ? null : undefined,
					includedLicensePrice: isInstitutionPaid ? usdPrice(includedLicenseAmount) : existingListing ? null : undefined,
					additionalLicensePrice: isInstitutionPaid ? usdPrice(additionalLicenseAmount) : existingListing ? null : undefined,
					licenseDurationDays: licenseMode === 'days' ? Number(licenseDurationDays) : null,
					licenseEndAt: licenseMode === 'fixed' ? toSavedDate(licenseEndAt, existingListing?.licenseEndAt) : null,
					price: designatedPayor === 'student'
						? usdPrice(priceAmount)
						: existingListing ? null : undefined,
					publishedAt: publishedAt ? toSavedDate(publishedAt, existingListing?.publishedAt) : existingListing ? null : undefined,
					startAt: toSavedDate(startAt, existingListing?.startAt),
				});
			} catch (requestError) {
				setError(requestError instanceof Error ? requestError.message : 'Listing could not be saved.');
			} finally {
				setSaving(false);
			}
		};
		if (existingListing || publishedAt) setReview(() => save);
		else await save();
	}

	return (
		<form className="institution-form section-game-listing-form" onSubmit={handleSubmit}>
			<section className="section-listing-group">
				<h3 ref={formTitleRef} tabIndex={-1}>Assignment</h3>
				<div className="institution-form-fields">
					<label>Section<select aria-label="Section" disabled={isLoading || Boolean(fixedSection)} onChange={(event) => {
						setSectionId(event.target.value);
						setCourseId('');
					}} required value={sectionId}>
						<option disabled value="">Select a section</option>
						{sectionList.map((section) => <option key={section.id} value={section.id}>{section.name} · {section.institution.name}</option>)}
					</select></label>
					<label>Game version<select disabled={isLoading} onChange={(event) => {
						setGameVersionId(event.target.value);
						setCustomizationId('');
					}} required value={gameVersionId}>
						<option disabled value="">Select a game version</option>
						{gameVersionList.filter((version) => !gameVersionSupportSuffix(version) || version.id === existingListing?.gameVersionId).map((version) => <option key={version.id} value={version.id}>{version.gameTitle} · {version.publisherVersion}{gameVersionSupportSuffix(version)}</option>)}
					</select></label>
					{selectedGameVersion && (selectedGameVersion.customizationList.length > 0 || customizationId) && <label>Game customization<select disabled={isLoading} onChange={(event) => setCustomizationId(event.target.value)} value={customizationId}>
						<option value="">Use default game configuration</option>
						{customizationId && !selectedGameVersion.customizationList.some((customization) => customization.id === customizationId) && <option value={customizationId}>Current customization unavailable</option>}
						{selectedGameVersion.customizationList.map((customization, index) => <option key={customization.id} value={customization.id}>{customizationOptionLabel(customization, index)}</option>)}
					</select></label>}
					{courseList.length > 1 && <label>Course<select onChange={(event) => setCourseId(event.target.value)} required value={selectedCourse?.id ?? ''}>
						<option disabled value="">Select a course</option>
						{courseList.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
					</select></label>}
				</div>
				{(selectedSection || selectedGameVersion) && <div className="section-listing-context">
					{selectedSection && <span>Language <strong>{selectedSection.language}</strong></span>}
					{courseList.length === 1 && selectedCourse && <span>Course <strong>{selectedCourse.name}</strong></span>}
					{selectedCourse && <span>Type <strong>{selectedCourse.courseType === 'game-based' ? 'Game-based' : 'Standard'}</strong></span>}
					{selectedGameVersion && <Link to={`/games/${selectedGameVersion.gameId}#game-version-${selectedGameVersion.id}`}>View version <ExternalLink aria-hidden="true" size={13}/></Link>}
				</div>}
				{selectedSection && courseList.length === 0 && <p className="game-empty-note">Link a course to this section before saving the listing.</p>}
				{!isLoading && (sectionList.length === 0 || gameVersionList.length === 0) && <p className="game-empty-note">An active section and a game version are required.</p>}
			</section>
			<section className="section-listing-group">
				<h3>Pricing <small>USD</small></h3>
				<div className="institution-form-fields">
					<label>Who pays?<select onChange={(event) => setDesignatedPayor(event.target.value as SectionGameListing['designatedPayor'])} value={designatedPayor}>
						<option value="student">Student</option>
						<option value="institution">Institution</option>
					</select></label>
					{!isInstitutionPaid && <label>Price per student<input min="0" onChange={(event) => setPriceAmount(event.target.value)} required step="0.01" type="number" value={priceAmount}/></label>}
				</div>
				{isInstitutionPaid && <div className="institution-form-fields section-game-pricing-fields">
						<label>Included licenses<input min="0" onChange={(event) => setIncludedLicenseQuantity(event.target.value)} required step="1" type="number" value={includedLicenseQuantity}/></label>
						<label>Package price<input min="0" onChange={(event) => setIncludedLicenseAmount(event.target.value)} required step="0.01" type="number" value={includedLicenseAmount}/></label>
						<label>Price per extra license<input min="0" onChange={(event) => setAdditionalLicenseAmount(event.target.value)} required step="0.01" type="number" value={additionalLicenseAmount}/></label>
					</div>}
			</section>

			<section className="section-listing-group">
				<h3>License expiration</h3>
				<div className="institution-form-fields">
					<label>Expires<select required value={licenseMode ?? ''} onChange={(event) => setLicenseMode(event.target.value === 'fixed' ? 'fixed' : 'days')}>
						<option disabled value="">Choose an expiration type</option>
						<option value="days">After a set number of days</option>
						<option value="fixed">On a fixed date</option>
					</select></label>
					{licenseMode === 'days'
						? <label>Days from license grant<input min="1" onChange={(event) => setLicenseDurationDays(event.target.value)} required step="1" type="number" value={licenseDurationDays}/></label>
						: licenseMode === 'fixed' && <DateField compact label="License ends" value={licenseEndAt} onChange={setLicenseEndAt} min={publishedAt > startAt ? publishedAt : startAt} strictlyAfterMin required endDate help="Checkouts and redemptions close by this time."/>}
				</div>
			</section>

			<section className="section-listing-group">
				<h3>Availability</h3>
				<div className="institution-form-fields section-listing-date-fields">
					<DateField compact label="Starts" value={startAt} onChange={setStartAt} required/>
					<DateField compact label="Ends" value={endAt} onChange={setEndAt} min={startAt} strictlyAfterMin required endDate/>
					<DateField compact label="Publish at" value={publishedAt} onChange={setPublishedAt} clearable help="Leave blank for a draft."/>
				</div>
			</section>

			<div className="section-listing-footer">
				{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
				<div className="institution-form-actions">
					<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
					<Button disabled={!selectedCourse || isLoading || isSaving || sectionList.length === 0 || gameVersionList.length === 0} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : existingListing ? 'Review changes' : publishedAt ? 'Review publication' : 'Create draft'}</Button>
				</div>
			</div>
			{review && <ActionConfirmation label={existingListing ? 'Save listing changes' : publicationLabel} onCancel={() => setReview(undefined)} onConfirm={() => void review()}>
				<p><strong>{selectedGameVersion?.gameTitle} · Version {selectedGameVersion?.publisherVersion}</strong> for <strong>{selectedSection?.name}</strong> ({selectedCourse?.name}). {publishedAt ? `Publication: ${formatDate(new Date(publishedAt).toISOString())}.` : 'New acquisitions will be disabled.'}</p>
				<p>Availability runs from {formatDate(new Date(startAt).toISOString())} to {formatDate(new Date(endAt).toISOString())}.</p>
				{existingListing && <p>Existing licenses, grades, and codes retain their original terms. Review pricing when ScholArk is connected to billing or booking.</p>}
				<p>{isInstitutionPaid
					? `Institution pays ${formatPrice(usdPrice(includedLicenseAmount))} for ${includedLicenseQuantity} licenses and ${formatPrice(usdPrice(additionalLicenseAmount))} per additional license.`
					: `Students pay ${formatPrice(usdPrice(priceAmount))} each.`}</p>
			</ActionConfirmation>}

		</form>
	);
}

function priceInputValue(price?: AdminGameListingPrice): string {
	return price ? (price.minorUnitAmount / 100).toFixed(2) : '';
}

function usdPrice(amount: string): AdminGameListingPrice {
	return { currency: 'USD', minorUnitAmount: Math.round(Number(amount) * 100) };
}

function toSavedDate(value: string, original?: string): string {
	return original && toLocalDateTimeInput(new Date(original)) === value ? original : new Date(value).toISOString();
}

function toLocalDateTimeInput(date: Date): string {
	const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
	return localDate.toISOString().slice(0, 16);
}

function SectionGameListingRow({ sectionGameListing: listing }: { sectionGameListing: SectionGameListing }) {
	const { fromHere } = useAdminNavigation();
	const state = listingState(listing);
	const statusLabel = listing.revisionOf ? 'Previous terms' : state === 'unpublished' ? 'Draft' : state;
	const availability = state === 'unpublished' ? undefined : state === 'scheduled'
		? 'Opens ' + assignmentDateFormat.format(new Date(Math.max(Date.parse(listing.startAt), Date.parse(listing.publishedAt ?? listing.startAt))))
		: (state === 'expired' ? 'Ended ' : 'Ends ') + assignmentDateFormat.format(new Date(listing.endAt));

	return (
		<li className="assignment-list-row">
			<div className="assignment-list-game">
				<Link state={fromHere} to={'/section-game-listings/' + listing.id}>{listing.gameTitle}</Link>
				<small>Version {listing.publisherVersion}{gameVersionSupportSuffix(listing)}</small>
			</div>
			<div className="assignment-list-section">
				<Link to={'/sections/' + listing.sectionId}>{listing.sectionName}</Link>
				<Link to={'/institutions/' + listing.institution.id}>{listing.institution.name}</Link>
			</div>
			<div className="assignment-list-access">
				<strong>{listing.designatedPayor === 'institution' ? 'Institution pays' : 'Student pays'}</strong>
				<small>{listing.designatedPayor === 'student' && listing.price ? formatPrice(listing.price) + ' per student' : formatLicenseTerms(listing)}</small>
			</div>
			<div className="assignment-list-status">
				<span className={'listing-state state-' + (listing.revisionOf ? 'previous' : state)}>{statusLabel}</span>
				{availability && <small>{availability}</small>}
			</div>
		</li>
	);
}

export function SectionGameListingDetailPage() {
	const { id = '' } = useParams();
	const { hash, state } = useLocation();
	const { back: educationBack } = useEducationNavigation();
	const { back: adminBack } = useAdminNavigation();
	const back = adminBack ?? educationBack;
	const returnPath = state?.availabilityPath;
	const availabilityPath = typeof returnPath === 'string' && /^\/games\/[^/?#]+\?tab=availability/.test(returnPath) ? returnPath : undefined;
	const [detail, setDetail] = useState<SectionGameListingDetail>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		const controller = new AbortController();
		setDetail(undefined);
		setError(undefined);
		getSectionGameListing(id, controller.signal)
			.then((value) => {
				if (!controller.signal.aborted) setDetail(value);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setError(requestError instanceof Error ? requestError.message : 'Section game details could not be loaded.');
			});

		return () => controller.abort();
	}, [id]);

	useEffect(() => {
		if (!detail || (hash !== '#section-game-users-title' && hash !== '#section-game-acquisition-code-title')) return;
		const target = document.getElementById(hash.slice(1));
		target?.focus({ preventScroll: true });
		target?.scrollIntoView({ block: 'start' });
	}, [detail, hash]);

	return (
		<section className="page-content" aria-labelledby="page-title">
			<Link className="back-link" state={back?.state ?? state?.gameNavigationState} to={back?.path ?? availabilityPath ?? '/section-game-listings'}><ArrowLeft size={15}/> {back ? 'Back' : availabilityPath ? 'Back to availability' : 'Section games'}</Link>
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !detail && <div className="detail-loading" role="status">Loading section game...</div>}
			{detail && <SectionGameListingDetails key={detail.sectionGameListing.id} {...detail}/>}
		</section>
	);
}

const discardEdits = { message: 'Discard your unsaved changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' };

function SectionGameListingDetails({ sectionGameListing: initialSectionGameListing, userList: initialUsers, acquisitionCodeList: initialCodes }: SectionGameListingDetail) {
	const [sectionGameListing, setSectionGameListing] = useState(initialSectionGameListing);
	const [userList, setUsers] = useState(initialUsers);
	const [codeList, setCodes] = useState(initialCodes);
	const [selected, setSelected] = useState<string[]>([]);
	const [newEndAt, setNewEndAt] = useState('');
	const [extensionOpen, setExtensionOpen] = useState(false);
	const [isExtending, setExtending] = useState(false);
	const [extensionError, setExtensionError] = useState('');
	const [userSearch, setUserSearch] = useState('');
	const userSearchRef = useRef<HTMLInputElement>(null);
	const shownUsers = userList.filter((user) => [user.firstName, user.lastName, user.email].join(' ').toLowerCase().includes(userSearch.trim().toLowerCase()));

	async function extend(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setExtending(true);
		setExtensionError('');
		try {
			const endAt = new Date(newEndAt).toISOString();
			await extendAdminSectionGameLicenses(sectionGameListing.id, selected, endAt);
			setUsers(userList.map((user) => selected.includes(user.licenseId) ? { ...user, licenseEndAt: endAt } : user));
			setSelected([]);
			setNewEndAt('');
			setExtensionOpen(false);
			setNotice('Selected licenses extended.');
			requestAnimationFrame(() => userSearchRef.current?.focus());
		} catch (error) {
			setExtensionError(error instanceof Error ? error.message : 'Licenses could not be extended.');
		} finally {
			setExtending(false);
		}
	}
	const state = listingState(sectionGameListing);
	const [isEditing, setEditing] = useState(() => !sectionGameListing.revisionOf && new URLSearchParams(window.location.search).get('action') === 'edit');
	const [notice, setNotice] = useState('');
	const institutionPaid = sectionGameListing.designatedPayor === 'institution';
	const canGenerateCode = institutionPaid && !sectionGameListing.revisionOf;
	const versionPath = '/games/' + sectionGameListing.gameId + '#game-version-' + sectionGameListing.gameVersionId;
	const now = Date.now();
	return (
		<>
			<header className="detail-heading section-listing-detail-heading">
				<div className="detail-mark"><Gamepad2 aria-hidden="true" size={22}/></div>
				<div>
					<p className="section-listing-detail-scope">
						<Link to={'/sections/' + sectionGameListing.sectionId}>{sectionGameListing.sectionName}</Link>
						<Link to={'/institutions/' + sectionGameListing.institution.id}>{sectionGameListing.institution.name}</Link>
					</p>
					<h1 id="page-title">{sectionGameListing.gameTitle}
						<Link className="section-listing-detail-version" to={versionPath} aria-label={'Game version ' + sectionGameListing.publisherVersion}>
							{sectionGameListing.publisherVersion}<ExternalLink aria-hidden="true" size={13}/>
						</Link>
					</h1>
					{gameVersionSupportSuffix(sectionGameListing) && <p className="section-listing-detail-note">{gameVersionSupportSuffix(sectionGameListing).replace(/^\s*·\s*/, '')}</p>}
				</div>
				<div className="section-listing-detail-actions">
					<span className={'listing-state state-' + state}>{sectionGameListing.revisionOf ? 'Previous terms' : state === 'unpublished' ? 'Draft' : state}</span>
					{!sectionGameListing.revisionOf && <Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit listing</Button>}
				</div>
			</header>
			{notice && <p className="section-listing-notice" role="status">{notice}</p>}
			{isEditing && <Modal title="Edit section game listing" description={sectionGameListing.sectionName} className="section-listing-modal" closeLabel="Close listing editor" onClose={() => setEditing(false)}><SectionGameListingForm
				existingListing={sectionGameListing}
				initialSectionId={sectionGameListing.sectionId}
				initialGameVersionId={sectionGameListing.gameVersionId}
				institutionId=""
				onCancel={() => setEditing(false)}
				onSubmit={async (input) => {
					await updateAdminSectionGameListing(sectionGameListing.id, { ...input, expectedRevision: sectionGameListing.editRevision });
					const detail = await getSectionGameListing(sectionGameListing.id);
					const listing = detail.sectionGameListing;
					setSectionGameListing(listing);
					setUsers(detail.userList);
					setCodes(detail.acquisitionCodeList);
					setSelected([]);
					setNotice('Listing updated.');
					setEditing(false);
				}}
			/></Modal>}
			<div className="section-listing-overview">
				<section className="detail-section section-listing-panel">
					<h2>Availability</h2>
					<dl className="section-listing-facts">
						<div><dt>Starts</dt><dd>{formatDate(sectionGameListing.startAt)}</dd></div>
						<div><dt>Ends</dt><dd>{formatDate(sectionGameListing.endAt)}</dd></div>
						<div><dt>Listing publication</dt><dd>{sectionGameListing.publishedAt ? formatDate(sectionGameListing.publishedAt) : 'Draft'}</dd></div>
					</dl>
				</section>
				<section className="detail-section section-listing-panel">
					<h2>Access and pricing</h2>
					<dl className="section-listing-facts">
						<div><dt>Who pays</dt><dd>{institutionPaid ? 'Institution' : 'Student'}</dd></div>
						<div><dt>License expiration</dt><dd>{formatLicenseTerms(sectionGameListing)}</dd></div>
						{institutionPaid ? <>
							<div><dt>Included licenses</dt><dd>{sectionGameListing.includedLicenseQuantity ?? '—'}</dd></div>
							<div><dt>Package price</dt><dd>{sectionGameListing.includedLicensePrice ? formatPrice(sectionGameListing.includedLicensePrice) : '—'}</dd></div>
							<div><dt>Price per extra license</dt><dd>{sectionGameListing.additionalLicensePrice ? formatPrice(sectionGameListing.additionalLicensePrice) : '—'}</dd></div>
						</> : <div><dt>Price per student</dt><dd>{formatPrice(sectionGameListing.price)}</dd></div>}
					</dl>
				</section>
				<section className="detail-section section-listing-panel section-listing-game-facts">
					<h2>Game configuration</h2>
					<dl className="section-listing-facts">
						<div><dt>Publisher</dt><dd><Link to={'/publishers/' + sectionGameListing.publisher.id}>{sectionGameListing.publisher.name}</Link></dd></div>
						<div><dt>Game publication</dt><dd>{formatDate(sectionGameListing.gamePublishedAt)}</dd></div>
						<div><dt>Customization</dt><dd>{sectionCustomizationLabel(sectionGameListing)}</dd></div>
						<div><dt>Language</dt><dd>{sectionGameListing.language}</dd></div>
						<div><dt>Course type</dt><dd>{sectionGameListing.courseType === 'game-based' ? 'Game-based' : 'Standard'}</dd></div>
					</dl>
				</section>
			</div>
			<section className="detail-section section-listing-panel" aria-labelledby="section-game-users-title">
				<div className="admin-panel-heading">
					<h2 id="section-game-users-title" tabIndex={-1}>Licenses <span className="section-listing-count">{userList.length}</span></h2>
				</div>
				{userList.length ? <>
					<div className="section-listing-license-tools">
						<label className="admin-list-search">Search licenses<input placeholder="Name or email" ref={userSearchRef} type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)}/></label>
						<Button disabled={!selected.length || selected.length > 100} onClick={(event) => {
							event.currentTarget.focus();
							setNewEndAt('');
							setExtensionError('');
							setExtensionOpen(true);
						}} size="sm" type="button">{selected.length ? `Extend selected licenses (${selected.length})` : 'Extend licenses'}</Button>
					</div>
					{selected.length > 100 && <p role="status">Select up to 100 licenses at a time.</p>}
					<div className="section-game-user-table">
						<table>
							<thead><tr><th scope="col">Select</th><th scope="col">Learner</th><th scope="col">Starts</th><th scope="col">Ends</th></tr></thead>
							<tbody>{shownUsers.map((user) => <tr key={user.licenseId}>
								<td><input aria-label={`Select ${user.email}`} type="checkbox" checked={selected.includes(user.licenseId)} disabled={isExtending} onChange={(event) => setSelected(event.target.checked ? [...selected, user.licenseId] : selected.filter((id) => id !== user.licenseId))}/></td>
								<th scope="row" className="section-listing-learner">
									<strong>{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</strong>
									{(user.firstName || user.lastName) && <span>{user.email}</span>}
								</th><td>{formatDate(user.licenseStartAt)}</td><td>{formatDate(user.licenseEndAt)}</td>
							</tr>)}</tbody>
						</table>
						{!shownUsers.length && <p className="section-listing-empty">No matching users.</p>}
					</div>
				</> : <p className="section-listing-empty">No users have acquired this section game.</p>}
				{extensionOpen && <Modal title="Extend selected licenses" description={`${selected.length} selected`} closeLabel="Close license editor"
					className="admin-compact-modal" busy={isExtending} discard={newEndAt ? discardEdits : undefined} onClose={() => setExtensionOpen(false)}>
					<form className="compact-edit-form" onSubmit={extend}>
						<DateField label="New license end" value={newEndAt} onChange={setNewEndAt} required endDate/>
						{extensionError && <p role="alert">{extensionError}</p>}
						<div className="scholark-modal-actions"><Button disabled={isExtending} size="sm" type="submit">{isExtending ? 'Extending…' : 'Extend licenses'}</Button></div>
					</form>
				</Modal>}
			</section>
			<section className="detail-section section-listing-panel" aria-labelledby="section-game-acquisition-code-title">
				<div className="admin-panel-heading">
					<h2 id="section-game-acquisition-code-title" tabIndex={-1}>Acquisition codes <span className="section-listing-count">{codeList.length}</span></h2>
				</div>
				<p className="section-listing-detail-note">{sectionGameListing.revisionOf
					? 'This listing shows previous terms and their existing codes.'
					: 'Single-code generation is available for institution-paid listings.'}</p>
				{canGenerateCode && <GenerateListingAcquisitionCode sectionGameListingId={sectionGameListing.id} onGenerated={async () => {
					const detail = await getSectionGameListing(sectionGameListing.id);
					setCodes(detail.acquisitionCodeList);
				}}/>}
				{codeList.length ? <ul className="section-listing-code-list">{codeList.map((code) => {
					const expiry = Date.parse(code.expiresAt);
					const codeState = code.revokedAt ? 'Revoked' : expiry <= now ? 'Expired' : 'Active';
					return <li key={code.id}>
						<Link to={'/acquisition-codes/' + code.id}><code>{code.code ?? 'Legacy code ending in ' + code.codeSuffix}</code></Link>
						<span>{code.usedCount} redeemed</span>
						<span>{code.revokedAt ? 'Revoked ' + formatDate(code.revokedAt) : (expiry <= now ? 'Expired ' : 'Expires ') + formatDate(code.expiresAt)}</span>
						<span className={'section-listing-code-status is-' + codeState.toLowerCase()}>{codeState}</span>
					</li>;
				})}</ul> : <p className="section-listing-empty">No codes assigned.</p>}
			</section>
		</>
	);
}
