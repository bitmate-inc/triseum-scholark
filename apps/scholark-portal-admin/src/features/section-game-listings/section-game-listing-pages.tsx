import { Button } from '@repo/ui/button';
import {
	AlertCircle,
	ArrowLeft,
	Check,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Gamepad2,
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
	useSearchParams
} from 'react-router-dom';

import { ActionConfirmation } from '../../components/action-confirmation';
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

function listingState(sectionGameListing: SectionGameListing): string {
	const now = Date.now();
	if (!sectionGameListing.publishedAt || new Date(sectionGameListing.publishedAt).getTime() > now) {
		return 'unpublished';
	}
	if (new Date(sectionGameListing.endAt).getTime() < now) {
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

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">Education</p>
					<h1 id="page-title">Section assignments</h1>
					<p className="page-description">Manage game access terms for specific sections.</p>
				</div>
				<div className="institution-heading-actions">
					<Button onClick={() => setCreateOpen(!isCreateOpen)} size="sm" type="button" variant={isCreateOpen ? 'outline' : 'default'}>{isCreateOpen ? <X size={14}/> : <Plus size={14}/>} {isCreateOpen ? 'Cancel' : 'Add listing'}</Button>
					<Button className="refresh-button" onClick={() => setReloadKey(reloadKey + 1)} size="sm" type="button" variant="outline"><RefreshCw size={15}/> Refresh</Button>
				</div>
			</div>
			{isCreateOpen && <SectionGameListingForm
				initialSectionId={sectionId}
				initialGameVersionId=""
				institutionId={institutionId}
				onCancel={() => setCreateOpen(false)}
				onSubmit={async (input) => {
					const listing = await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
					setCreateOpen(false);
					navigate(`/section-game-listings/${listing.id}`, { state: fromHere });
				}}
			/>}
			{institutionId && <p className="filter-context">Filtered by institution <Link to={`/institutions/${institutionId}`}>view institution <ExternalLink size={13}/></Link></p>}
			{sectionId && <p className="filter-context">Filtered by section <Link to={`/sections/${sectionId}`}>view section <ExternalLink size={13}/></Link></p>}
			<div className="table-toolbar">
				<label className="search-field">
					<Search aria-hidden="true" size={17}/>
					<input aria-label="Search section game listings" onChange={(event) => {
						update({ q: event.target.value, offset: '' }, true);
					}} placeholder="Search games, sections" value={search}/>
				</label>
				<label className="status-filter">State<select aria-label="Filter section assignment state" onChange={(event) => update({ state: event.target.value, offset: '' })} value={listingFilter}>
					{listingFilterOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
				</select></label>
			</div>
			<div className="table-frame">
				<div className="institution-table-header section-game-listing-table-header">
					<span>Game</span><span>Section</span><span>Institution</span><span>Status</span><span/>
				</div>
				{error && <div className="inline-error" role="alert"><AlertCircle size={17}/><span>{error}</span><Button onClick={() => setReloadKey(reloadKey + 1)} size="sm" variant="outline">Try again</Button></div>}
				{isLoading && <div aria-label="Loading section games" className="table-loading" role="status"><span/><span/><span/><span/></div>}
				{!isLoading && !error && result?.sectionGameListingList.length === 0 && <div className="empty-state"><div className="empty-mark"><Gamepad2 size={20}/></div><strong>No section games found</strong><p>Try a different search or institution.</p></div>}
				{!isLoading && !error && result && result.sectionGameListingList.length > 0 && <div className="institution-rows">{result.sectionGameListingList.map((sectionGameListing) => <SectionGameListingRow sectionGameListing={sectionGameListing} key={sectionGameListing.id}/>)}</div>}
			</div>
			<div className="table-pagination">
				<span>{totalItemCount === 0 ? 'No section games' : `Showing ${firstItem}–${lastItem} of ${totalItemCount}`}</span>
				<div>
					<Button aria-label="Previous page" disabled={offset === 0 || isLoading} onClick={() => update({ offset: String(Math.max(0, offset - pageSize)) })} size="icon" variant="outline"><ChevronLeft size={16}/></Button>
					<Button aria-label="Next page" disabled={offset + pageSize >= totalItemCount || isLoading} onClick={() => update({ offset: String(offset + pageSize) })} size="icon" variant="outline"><ChevronRight size={16}/></Button>
				</div>
			</div>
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
		title?.focus();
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
					endAt: new Date(endAt).toISOString(),
					gameVersionId,
					includedLicenseQuantity: isInstitutionPaid ? Number(includedLicenseQuantity) : existingListing ? null : undefined,
					includedLicensePrice: isInstitutionPaid ? usdPrice(includedLicenseAmount) : existingListing ? null : undefined,
					additionalLicensePrice: isInstitutionPaid ? usdPrice(additionalLicenseAmount) : existingListing ? null : undefined,
					licenseDurationDays: licenseMode === 'days' ? Number(licenseDurationDays) : null,
					licenseEndAt: licenseMode === 'fixed' ? new Date(licenseEndAt).toISOString() : null,
					price: designatedPayor === 'student'
						? usdPrice(priceAmount)
						: existingListing ? null : undefined,
					publishedAt: publishedAt ? new Date(publishedAt).toISOString() : existingListing ? null : undefined,
					startAt: new Date(startAt).toISOString(),
				});
			} catch (requestError) {
				setError(requestError instanceof Error ? requestError.message : 'Listing could not be saved.');
			} finally {
				setSaving(false);
			}
		};
		if (publishedAt) setReview(() => save);
		else await save();
	}

	return (
		<form className="institution-form section-game-listing-form" onSubmit={handleSubmit}>
			<div className="institution-form-fields">
				<div className="game-listing-form-section-heading institution-form-description"><h3 ref={formTitleRef} tabIndex={-1}>Assignment</h3><p>Choose the section and game version this listing belongs to.</p></div>
				<label>Section<select aria-label="Section" disabled={isLoading || Boolean(fixedSection)} onChange={(event) => {
					setSectionId(event.target.value);
					setCourseId('');
				}} required value={sectionId}>
					<option disabled value="">Select a section</option>
					{sectionList.map((section) => <option key={section.id} value={section.id}>{section.institution.name} · {section.name}</option>)}
				</select></label>
				<label>Game version<select disabled={isLoading} onChange={(event) => {
					setGameVersionId(event.target.value);
					setCustomizationId('');
				}} required value={gameVersionId}>
					<option disabled value="">Select a game version</option>
					{gameVersionList.filter((version) => !gameVersionSupportSuffix(version) || version.id === existingListing?.gameVersionId).map((version) => <option key={version.id} value={version.id}>{version.gameTitle} · Version {version.publisherVersion}{gameVersionSupportSuffix(version)}</option>)}
				</select></label>
				<label>Game customization<select disabled={isLoading || !selectedGameVersion} onChange={(event) => setCustomizationId(event.target.value)} value={customizationId}>
					<option value="">Use default game configuration</option>
					{customizationId && selectedGameVersion && !selectedGameVersion.customizationList.some((customization) => customization.id === customizationId) && <option value={customizationId}>Current customization unavailable</option>}
					{selectedGameVersion?.customizationList.map((customization, index) => <option key={customization.id} value={customization.id}>{customizationOptionLabel(customization, index)}</option>)}
				</select><span>{selectedGameVersion?.customizationList.length ? 'Choose a saved configuration for this version, or use its default.' : 'No saved customizations are available for this version; the default will be used.'}</span></label>
				{selectedGameVersion && <div className="game-listing-version-reference institution-form-description">
					<span>Selected version</span>
					<Link to={`/games/${selectedGameVersion.gameId}#game-version-${selectedGameVersion.id}`}>
						{selectedGameVersion.gameTitle} · Version {selectedGameVersion.publisherVersion}{gameVersionSupportSuffix(selectedGameVersion)}<ExternalLink aria-hidden="true" size={14}/>
					</Link>
				</div>}
				<label>Section language<input readOnly value={selectedSection?.language ?? ''}/></label>
				{courseList.length > 1
					? <label>Course<select aria-label="Course" onChange={(event) => setCourseId(event.target.value)} required value={selectedCourse?.id ?? ''}>
						<option disabled value="">Select a course</option>
						{courseList.map((course) => <option key={course.id} value={course.id}>{course.name} · {course.courseType === 'game-based' ? 'Game-based' : 'Standard'}</option>)}
					</select></label>
					: <label>Course type<input readOnly value={selectedCourse ? (selectedCourse.courseType === 'game-based' ? 'Game-based' : 'Standard') : ''}/></label>}
				<div className="game-listing-form-section-heading institution-form-description"><h3>Access terms</h3><p>Set who pays and how long the license lasts.</p></div>
				<label>Designated payor<select onChange={(event) => setDesignatedPayor(event.target.value as SectionGameListing['designatedPayor'])} value={designatedPayor}>
					<option value="student">Student</option>
					<option value="institution">Institution</option>
				</select></label>
				<fieldset className="section-game-terms">
					<legend>License expiration</legend>
					<div className="section-game-license-options">
						<label><input checked={licenseMode === 'days'} name="license-expiration" onChange={() => setLicenseMode('days')} required type="radio" value="days"/>Duration in days</label>
						<label><input checked={licenseMode === 'fixed'} name="license-expiration" onChange={() => setLicenseMode('fixed')} required type="radio" value="fixed"/>Fixed end date and time</label>
					</div>
					{licenseMode === 'days'
						? <label>License duration (days)<input min="1" onChange={(event) => setLicenseDurationDays(event.target.value)} required step="1" type="number" value={licenseDurationDays}/><span>Measured from the date each license is granted.</span></label>
						: licenseMode === 'fixed' && <label>License end date and time<input min={startAt} onChange={(event) => setLicenseEndAt(event.target.value)} required type="datetime-local" value={licenseEndAt}/><span>All licenses expire at this time. New checkouts and code redemptions close by this time.</span></label>}
				</fieldset>
				{selectedSection && courseList.length === 0 && <p className="game-empty-note">Link a course to this section before saving the listing.</p>}
				{isInstitutionPaid ? <fieldset className="section-game-terms">
					<legend>Institution pricing (USD)</legend>
					<div className="section-game-pricing-fields">
						<label>Included licenses<input min="0" onChange={(event) => setIncludedLicenseQuantity(event.target.value)} required step="1" type="number" value={includedLicenseQuantity}/><span>Licenses covered by the package.</span></label>
						<label>Package price<input min="0" onChange={(event) => setIncludedLicenseAmount(event.target.value)} required step="0.01" type="number" value={includedLicenseAmount}/><span>Total price for the included licenses.</span></label>
						<label>Price per additional license<input min="0" onChange={(event) => setAdditionalLicenseAmount(event.target.value)} required step="0.01" type="number" value={additionalLicenseAmount}/><span>Applies to each license granted above the included quantity.</span></label>
					</div>
				</fieldset> : <label>Student price (USD)<input min="0" onChange={(event) => setPriceAmount(event.target.value)} required step="0.01" type="number" value={priceAmount}/><span>Charged to each student at checkout.</span></label>}
				<div className="game-listing-form-section-heading institution-form-description"><h3>Availability</h3><p>Choose when this assignment opens and whether it is published.</p></div>
				<label>Starts<input onChange={(event) => setStartAt(event.target.value)} required type="datetime-local" value={startAt}/></label>
				<label>Ends<input min={startAt} onChange={(event) => setEndAt(event.target.value)} required type="datetime-local" value={endAt}/><span>Must be after the start date.</span></label>
				<label>Publish at<input onChange={(event) => setPublishedAt(event.target.value)} type="datetime-local" value={publishedAt}/><span>Leave blank to keep this listing in draft.</span></label>
			</div>
			{!isLoading && (sectionList.length === 0 || gameVersionList.length === 0) && <p className="game-empty-note">An active section and a game version are required.</p>}
			{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/>{error}</div>}
			<div className="institution-form-actions">
				<Button disabled={isSaving} onClick={onCancel} size="sm" type="button" variant="outline"><X size={14}/> Cancel</Button>
				<Button disabled={!selectedCourse || isLoading || isSaving || sectionList.length === 0 || gameVersionList.length === 0} size="sm" type="submit"><Check size={14}/>{isSaving ? 'Saving...' : publishedAt ? 'Review publication' : existingListing ? 'Save draft' : 'Create draft'}</Button>
			</div>
			{review && <ActionConfirmation label={publicationLabel} onCancel={() => setReview(undefined)} onConfirm={() => void review()}>
				<p><strong>{selectedGameVersion?.gameTitle} · Version {selectedGameVersion?.publisherVersion}</strong> will be published for <strong>{selectedSection?.name}</strong> ({selectedCourse?.name}) on {formatDate(new Date(publishedAt).toISOString())}.</p>
				<p>Availability runs from {formatDate(new Date(startAt).toISOString())} to {formatDate(new Date(endAt).toISOString())}. Published assignment terms are locked.</p>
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

function toLocalDateTimeInput(date: Date): string {
	const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
	return localDate.toISOString().slice(0, 16);
}

function SectionGameListingRow({ sectionGameListing }: { sectionGameListing: SectionGameListing }) {
	const { fromHere } = useAdminNavigation();
	const state = listingState(sectionGameListing);
	return (
		<div className="institution-row section-row section-game-listing-row">
			<div className="institution-name-cell">
				<div className="institution-row-mark"><Gamepad2 size={17}/></div>
				<div><Link state={fromHere} to={`/section-game-listings/${sectionGameListing.id}`}>{sectionGameListing.gameTitle}</Link><span>{sectionGameListing.publisher.name} · {sectionGameListing.language} · {sectionGameListing.courseType.replaceAll('-', ' ')}</span></div>
			</div>
			<Link className="listing-section" to={`/sections/${sectionGameListing.sectionId}`}>{sectionGameListing.sectionName}</Link>
			<Link className="listing-institution" to={`/institutions/${sectionGameListing.institution.id}`}>{sectionGameListing.institution.name}</Link>
			<span className={`listing-state state-${state}`}>{state}</span>
			<Link aria-label={`Open ${sectionGameListing.gameTitle} listing`} className="row-open" state={fromHere} to={`/section-game-listings/${sectionGameListing.id}`}><ExternalLink size={15}/></Link>
		</div>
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

function SectionGameListingDetails({ sectionGameListing: initialSectionGameListing, userList: initialUsers, acquisitionCodeList: initialCodes }: SectionGameListingDetail) {
	const [sectionGameListing, setSectionGameListing] = useState(initialSectionGameListing);
	const [userList, setUsers] = useState(initialUsers);
	const [codeList, setCodes] = useState(initialCodes);
	const [selected, setSelected] = useState<string[]>([]);
	const [newEndAt, setNewEndAt] = useState('');
	const [isExtending, setExtending] = useState(false);
	const [extensionError, setExtensionError] = useState('');
	const [userSearch, setUserSearch] = useState('');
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
			setNotice('Selected licenses extended.');
		} catch (error) {
			setExtensionError(error instanceof Error ? error.message : 'Licenses could not be extended.');
		} finally {
			setExtending(false);
		}
	}
	const state = listingState(sectionGameListing);
	const isPublished = Boolean(sectionGameListing.publishedAt && new Date(sectionGameListing.publishedAt).getTime() <= Date.now());
	const navigate = useNavigate();
	const { state: navigationState } = useLocation();
	const [isEditing, setEditing] = useState(false);
	const [editingPrice, setEditingPrice] = useState(false);
	const [priceError, setPriceError] = useState('');
	const [isSavingPrice, setSavingPrice] = useState(false);
	const [notice, setNotice] = useState('');
	const [params] = useSearchParams();
	const [isReplacementOpen, setReplacementOpen] = useState(isPublished && params.get('action') === 'replace');
	return (
		<>
			<div className="detail-heading">
				<div className="detail-mark"><Gamepad2 size={22}/></div>
				<div>
					<p className="eyebrow">Education / Section games</p>
					<h1 id="page-title">{sectionGameListing.gameTitle}</h1>
					<p className="page-description">{sectionGameListing.sectionName} · {sectionGameListing.institution.name}</p>
				</div>
				<span className={`listing-state state-${state}`}>{state}</span>
				{isPublished
					? <Button className="refresh-button" onClick={() => setReplacementOpen(!isReplacementOpen)} size="sm" type="button" variant={isReplacementOpen ? 'default' : 'outline'}>{isReplacementOpen ? <X size={14}/> : <Plus size={14}/>} {isReplacementOpen ? 'Cancel replacement' : 'Create replacement'}</Button>
					: <Button className="refresh-button" onClick={() => setEditing(!isEditing)} size="sm" type="button" variant={isEditing ? 'default' : 'outline'}>{isEditing ? <X size={14}/> : <Check size={14}/>} {isEditing ? 'Cancel edit' : 'Edit listing'}</Button>}
			</div>
			{notice && <p role="status">{notice}</p>}
			{isPublished && <section className="detail-section">
				<Button onClick={() => setEditingPrice(!editingPrice)} size="sm" type="button" variant="outline">{editingPrice ? 'Cancel price edit' : 'Edit price'}</Button>
				{editingPrice && <form className="institution-form" onSubmit={async (event) => {
					event.preventDefault();
					const form = new FormData(event.currentTarget);
					const amount = (name: string) => Math.round(Number(form.get(name)) * 100);
					setPriceError('');
					setSavingPrice(true);
					try {
						setSectionGameListing(await updateAdminSectionGameListing(sectionGameListing.id, {
							...(sectionGameListing.designatedPayor === 'student'
								? { price: { currency: sectionGameListing.price?.currency ?? 'USD', minorUnitAmount: amount('price') } }
								: {
									includedLicensePrice: { currency: sectionGameListing.includedLicensePrice?.currency ?? 'USD', minorUnitAmount: amount('includedPrice') },
									additionalLicensePrice: { currency: sectionGameListing.additionalLicensePrice?.currency ?? 'USD', minorUnitAmount: amount('additionalPrice') },
								}),
						}));
						setEditingPrice(false);
						setNotice('Listing prices updated.');
					} catch (error) {
						setPriceError(error instanceof Error ? error.message : 'Price could not be saved.');
					} finally {
						setSavingPrice(false);
					}
				}}>
					{sectionGameListing.designatedPayor === 'student' ? <label>Price ({sectionGameListing.price?.currency ?? 'USD'})<input name="price" type="number" step="0.01" min="0" required defaultValue={(sectionGameListing.price?.minorUnitAmount ?? 0) / 100}/></label> : <>
						<label>Package price ({sectionGameListing.includedLicensePrice?.currency ?? 'USD'})<input name="includedPrice" type="number" step="0.01" min="0" required defaultValue={(sectionGameListing.includedLicensePrice?.minorUnitAmount ?? 0) / 100}/></label>
						<label>Additional license price ({sectionGameListing.additionalLicensePrice?.currency ?? 'USD'})<input name="additionalPrice" type="number" step="0.01" min="0" required defaultValue={(sectionGameListing.additionalLicensePrice?.minorUnitAmount ?? 0) / 100}/></label>
					</>}
					<p className="game-empty-note">Price edits apply to future charges. Review price changes when ScholArk is connected to a billing or booking system.</p>
					{priceError && <p role="alert">{priceError}</p>}
					<Button disabled={isSavingPrice} size="sm" type="submit">Save price</Button>
				</form>}
			</section>}
			{isEditing && <SectionGameListingForm
				existingListing={sectionGameListing}
				initialSectionId={sectionGameListing.sectionId}
				initialGameVersionId={sectionGameListing.gameVersionId}
				institutionId={sectionGameListing.institution.id}
				onCancel={() => setEditing(false)}
				onSubmit={async (input) => {
					const listing = await updateAdminSectionGameListing(sectionGameListing.id, input);
					setSectionGameListing(listing);
					setNotice(!listing.publishedAt ? 'Assignment draft saved.' : Date.parse(listing.publishedAt) > Date.now()
						? `Assignment scheduled for ${formatDate(listing.publishedAt)}.`
						: 'Assignment published.');
					setEditing(false);
				}}
			/>}
			{isReplacementOpen && <p className="game-empty-note">A published listing keeps its original terms. Review the copied settings and choose dates for the replacement.</p>}
			{isReplacementOpen && <SectionGameListingForm
				initialTerms={sectionGameListing}
				initialSectionId={sectionGameListing.sectionId}
				initialGameVersionId={sectionGameListing.gameVersionId}
				institutionId={sectionGameListing.institution.id}
				onCancel={() => setReplacementOpen(false)}
				onSubmit={async (input) => {
					const replacement = await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
					navigate(`/section-game-listings/${replacement.id}`, { state: navigationState });
				}}
			/>}
			<div className="detail-section">
				<h2>Listing profile</h2>
				<dl className="detail-grid">
					<div><dt>Institution</dt><dd><Link to={`/institutions/${sectionGameListing.institution.id}`}>{sectionGameListing.institution.name}<ExternalLink size={13}/></Link></dd></div>
					<div><dt>Section</dt><dd><Link to={`/sections/${sectionGameListing.sectionId}`}>{sectionGameListing.sectionName}<ExternalLink size={13}/></Link></dd></div>
					<div><dt>Listing publication</dt><dd>{formatDate(sectionGameListing.publishedAt)}</dd></div>
					<div><dt>Game publication</dt><dd>{formatDate(sectionGameListing.gamePublishedAt)}</dd></div>
					<div><dt>Starts</dt><dd>{formatDate(sectionGameListing.startAt)}</dd></div>
					<div><dt>Ends</dt><dd>{formatDate(sectionGameListing.endAt)}</dd></div>
					<div><dt>Publisher</dt><dd><Link to={`/publishers/${sectionGameListing.publisher.id}`}>{sectionGameListing.publisher.name}<ExternalLink aria-hidden="true" size={13}/></Link></dd></div>
				</dl>
			</div>
			<div className="detail-section">
				<h2>Listing terms</h2>
				<dl className="detail-grid">
					<div><dt>Designated payor</dt><dd>{sectionGameListing.designatedPayor}</dd></div>
					{sectionGameListing.designatedPayor === 'institution' ? <>
						<div><dt>Included licenses</dt><dd>{sectionGameListing.includedLicenseQuantity ?? '—'}</dd></div>
						<div><dt>Package price</dt><dd>{sectionGameListing.includedLicensePrice ? formatPrice(sectionGameListing.includedLicensePrice) : '—'}</dd></div>
						<div><dt>Price per additional license</dt><dd>{sectionGameListing.additionalLicensePrice ? formatPrice(sectionGameListing.additionalLicensePrice) : '—'}</dd></div>
					</> : <div><dt>Student price</dt><dd>{formatPrice(sectionGameListing.price)}</dd></div>}
					<div><dt>License duration</dt><dd>{formatLicenseTerms(sectionGameListing)}</dd></div>
					<div><dt>Game version</dt><dd><Link to={`/games/${sectionGameListing.gameId}#game-version-${sectionGameListing.gameVersionId}`}>{sectionGameListing.gameTitle} · Version {sectionGameListing.publisherVersion}{gameVersionSupportSuffix(sectionGameListing)}<ExternalLink aria-hidden="true" size={13}/></Link></dd></div>
					<div><dt>Customization</dt><dd>{sectionCustomizationLabel(sectionGameListing)}{sectionGameListing.customizationId && <> · <Link to={`/games/${sectionGameListing.gameId}#game-version-${sectionGameListing.gameVersionId}`}>View game version</Link></>}</dd></div>
					<div><dt>Language</dt><dd>{sectionGameListing.language}</dd></div>
					<div><dt>Course type</dt><dd>{sectionGameListing.courseType.replaceAll('-', ' ')}</dd></div>
				</dl>
			</div>
			<section className="detail-section" aria-labelledby="section-game-acquisition-code-title">
				<h2 id="section-game-acquisition-code-title" tabIndex={-1}>Acquisition codes</h2>
				<p className="game-empty-note">Single-code generation is available for institution-paid listings.</p>
				{sectionGameListing.designatedPayor === 'institution' && <GenerateListingAcquisitionCode sectionGameListingId={sectionGameListing.id} onGenerated={async () => {
					const detail = await getSectionGameListing(sectionGameListing.id);
					setCodes(detail.acquisitionCodeList);
				}}/>}
				{codeList.length ? <ul className="related-record-list">{codeList.map((code) => <li key={code.id}>
					<Link to={`/acquisition-codes/${code.id}`}>{code.code ?? `Legacy code ending in ${code.codeSuffix}`}</Link>
					<small>{code.usedCount} redeemed · {code.revokedAt ? 'Revoked' : `Expires ${formatDate(code.expiresAt)}`}</small>
				</li>)}</ul> : <p>No codes assigned.</p>}
			</section>
			<section className="detail-section" aria-labelledby="section-game-users-title">
				<h2 id="section-game-users-title" tabIndex={-1}>Users ({userList.length})</h2>
				{userList.length ? <form className="institution-form" onSubmit={extend}>
					<div className="institution-form-fields">
						<label>Search users<input type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)}/></label>
						<label>New license end<input type="datetime-local" value={newEndAt} required onChange={(event) => setNewEndAt(event.target.value)}/></label>
					</div>
					<div className="section-game-user-table">
						<table>
							<thead><tr><th scope="col">Select</th><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Starts</th><th scope="col">Ends</th></tr></thead>
							<tbody>{shownUsers.map((user) => <tr key={user.licenseId}>
								<td><input aria-label={`Select ${user.email}`} type="checkbox" checked={selected.includes(user.licenseId)} disabled={isExtending} onChange={(event) => setSelected(event.target.checked ? [...selected, user.licenseId] : selected.filter((id) => id !== user.licenseId))}/></td>
								<td>{[user.firstName, user.lastName].filter(Boolean).join(' ') || '—'}</td>
								<td>{user.email}</td><td>{formatDate(user.licenseStartAt)}</td><td>{formatDate(user.licenseEndAt)}</td>
							</tr>)}</tbody>
						</table>
						{!shownUsers.length && <p>No matching users.</p>}
					</div>
					{extensionError && <p role="alert">{extensionError}</p>}
					<Button disabled={!selected.length || selected.length > 100 || isExtending} size="sm" type="submit">{isExtending ? 'Extending…' : `Extend selected licenses (${selected.length})`}</Button>
				</form> : <p className="section-related-empty">No users have acquired this section game.</p>}
			</section>
		</>
	);
}
