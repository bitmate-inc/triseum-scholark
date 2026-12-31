import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	AlertCircle,
	ArrowLeft,
	Building2,
	Check,
	ExternalLink,
	Gamepad2,
	Pencil,
	Plus,
	RefreshCw,
	Search,
} from 'lucide-react';
import {
	type FormEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState
} from 'react';
import {
	Link,
	useLocation,
	useNavigate,
	useParams,
} from 'react-router-dom';

import { type AdminListPage, AdminListStatus } from '../../components/admin-list-status';
import { AdminRecordPicker } from '../../components/admin-record-search';
import { AdminReviewChanges } from '../../components/admin-review-changes';
import { AdminSecondaryFilters } from '../../components/admin-secondary-filters';
import { AdminSortSelect } from '../../components/admin-sort-select';
import { AdminTablePagination,useAdminPageSize } from '../../components/admin-table-pagination';
import { DateField } from '../../components/date-field';
import { EducationBreadcrumb } from '../../components/education-breadcrumb';
import { EducationDirectoryHeading } from '../../components/education-directory-heading';
import { EducationTable } from '../../components/education-table';
import { FormFieldLabel } from '../../components/form-field-label';
import { FragmentLink } from '../../components/fragment-link';
import { availabilityLabels,ListingAvailability } from '../../components/listing-availability';
import { getAcquisitionCodeDisplay } from '../../lib/acquisition-code-display';
import {
	type AdminGameListingPrice,
	type AdminGameProfile,
	type AdminGameVersionOption,
	createAdminSectionGameListing,
	type CreateAdminSectionGameListingInput,
	extendAdminSectionGameLicenses,
	getAdminGame,
	getAllAdminGameVersions,
	getSection,
	getSectionGameListing,
	getSectionGameListingList,
	getSectionListingRecords,
	type Section,
	type SectionGameListing,
	type SectionGameListingDetail,
	type SectionGameListingListResponse,
	updateAdminSectionGameListing,
} from '../../lib/admin-api';
import { useAdminFilters, useAdminNavigation } from '../../lib/admin-navigation';
import { getAdminSort, sectionGameSortOptions } from '../../lib/admin-sort';
import {
	institutionGameListingsPath,
	isEducationDirectoryPath,
	sectionGamesPath,
	useEducationListFilters,
	useEducationNavigation
} from '../../lib/education-navigation';
import { formatLicenseTerms } from '../../lib/format-license-terms';
import { gameVersionSupportSuffix } from '../../lib/game-version-support';
import { listingFilterOptions } from '../../lib/listing-filters';
import { useDebouncedSearch } from '../../lib/use-debounced-search';
import { GenerateListingAcquisitionCode } from '../acquisition-codes/acquisition-code-generation';

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const assignmentDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function listingPublication(listing: SectionGameListing): { style: string; label: string } {
	if (listing.revisionOf) return { style: 'previous', label: 'Previous terms' };
	if (!listing.publishedAt) return { style: 'unpublished', label: 'Draft' };
	if (Date.parse(listing.publishedAt) > Date.now()) return { style: 'scheduled', label: 'Scheduled' };
	return { style: 'active', label: 'Published' };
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
	return <SectionGameListingList/>;
}

export function SectionGameListingList({ institutionScope }: { institutionScope?: string }) {
	const { params: searchParams, update, offset: requestedOffset } = useAdminFilters();
	const { back: adminBack } = useAdminNavigation();
	const { back: educationBack, fromHere } = useEducationNavigation();
	const back = adminBack ?? educationBack;
	const navigate = useNavigate();
	const institutionId = institutionScope ?? searchParams.get('institutionId') ?? '';
	const sectionId = searchParams.get('sectionId') ?? '';
	const search = searchParams.get('q') ?? '';
	const listingFilter = searchParams.get('state') ?? '';
	const availability = searchParams.get('availability') ?? '';
	const openWindow = searchParams.get('openWindow') ?? '';
	const gameId = searchParams.get('gameId') ?? '';
	const gameVersionId = searchParams.get('gameVersionId') ?? '';
	const designatedPayor = searchParams.get('designatedPayor') ?? '';
	const pricingFilter = searchParams.get('pricing') ?? '';
	const sortOptions = institutionScope ? sectionGameSortOptions.filter(([value]) => !value.startsWith('institution-')) : sectionGameSortOptions;
	const sort = getAdminSort(searchParams.get('sort'), sortOptions);
	const pageSize = useAdminPageSize(searchParams.get('limit'));
	const offset = Math.floor(requestedOffset / pageSize) * pageSize;
	const [game, setGame] = useState<AdminGameProfile>();
	const gameVersions = game?.id === gameId ? game.versionList : undefined;
	const debouncedSearch = useDebouncedSearch(search);
	const isSearchPending = search.trim() !== debouncedSearch;
	const [reloadKey, setReloadKey] = useState(0);
	const [result, setResult] = useState<AdminListPage<SectionGameListingListResponse>>();
	const [isCreateOpen, setCreateOpen] = useState(false);
	const [error, setError] = useState<string>();
	const [isLoading, setLoading] = useState(true);

	useEffect(() => {
		if (!gameId) return;
		const controller = new AbortController();
		void getAdminGame(gameId, controller.signal).then((value) => {
			if (!controller.signal.aborted) setGame(value);
		}).catch(() => undefined);
		return () => controller.abort();
	}, [gameId]);

	useEffect(() => {
		if (isSearchPending) {
			setLoading(true);
			setError(undefined);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		getSectionGameListingList(debouncedSearch, offset, institutionId, sectionId, controller.signal, pageSize, gameId, listingFilter, {
			gameVersionId, designatedPayor, availability, pricing: pricingFilter, sort, openWindow,
		})
			.then((value) => {
				if (!controller.signal.aborted) setResult({ ...value, offset, limit: pageSize, sort });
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
	}, [sectionId, institutionId, listingFilter, offset, pageSize, reloadKey, isSearchPending, debouncedSearch, gameId, gameVersionId, designatedPayor, availability, pricingFilter, sort, openWindow]);

	const totalItemCount = result?.totalItemCount ?? 0;
	const returnLink = back && !isEducationDirectoryPath(back.path) ? back : undefined;
	function sortHeading(label: string, field: string) {
		const current = result?.sort || 'start-desc';
		const ascending = current === field + '-asc';
		return <button className="education-sort-heading" type="button" aria-label={`Sort by ${label}`}
			onClick={() => update({ sort: field + (ascending ? '-desc' : '-asc'), offset: '' })}>
			{label} {ascending ? '↑' : current === field + '-desc' ? '↓' : '↕'}
		</button>;
	}

	const hasFilters = Boolean(search || listingFilter || availability || openWindow || (!institutionScope && institutionId) || sectionId || gameId || gameVersionId || designatedPayor || pricingFilter);

	const listingActions = <>
		<Button aria-label="Refresh game listings" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)}
			size="icon" type="button" variant="outline"><RefreshCw aria-hidden="true" size={15}/></Button>
		<Button onClick={() => setCreateOpen(true)} size="sm" type="button"><Plus aria-hidden="true" size={14}/> {institutionScope ? 'Assign a game' : 'Add listing'}</Button>
	</>;

	return (
		<section className={institutionScope ? 'assignment-list-page' : 'page-content assignment-list-page education-page'} aria-labelledby={institutionScope ? 'institution-listings-title' : 'page-title'}>
			{institutionScope ? <div className="education-list-heading">
				<h2 id="institution-listings-title">Game listings</h2>
				<div className="institution-heading-actions">{listingActions}</div>
			</div> : <EducationDirectoryHeading path="/section-game-listings">{listingActions}</EducationDirectoryHeading>}
			{!institutionScope && (returnLink || institutionId) && <nav aria-label="Education navigation" className="education-return-links">
				{returnLink && <Link className="back-link" state={returnLink.state} to={returnLink.path}>
					<ArrowLeft aria-hidden="true" size={15}/> {returnLink.path.startsWith('/games/') ? 'Back to availability' : 'Back to previous view'}
				</Link>}
				{!returnLink && institutionId && <Link className="back-link" to={institutionGameListingsPath(institutionId)}><Building2 aria-hidden="true" size={15}/> Back to institution</Link>}
			</nav>}
			{isCreateOpen && <SectionGameListingForm title={institutionScope ? 'Assign a game' : 'Add game listing'}
				initialSectionId={sectionId}
				initialGameVersionId={gameVersionId}
				gameId={gameId || undefined}
				institutionId={institutionId}
				onCancel={() => setCreateOpen(false)}
				onSubmit={async (input) => {
					const listing = await createAdminSectionGameListing(toCreateSectionGameListingInput(input));
					setCreateOpen(false);
					navigate('/section-game-listings/' + listing.id, { state: fromHere });
				}}
			/>}
			<div className="assignment-list-filters listing-directory-filters">
				<div className="assignment-list-filter-controls">
					<label className="search-field">
						<Search aria-hidden="true" size={17}/>
						<input aria-label="Search section games" onChange={(event) => update({ q: event.target.value, offset: '' }, true)}
							placeholder={institutionScope ? 'Search by game, section, or code' : 'Search by game, institution, section, or code'} type="search" value={search}/>
					</label>
					<label className="status-filter">Listing state<select onChange={(event) => update({ state: event.target.value, offset: '' })} value={listingFilter}>
						{listingFilterOptions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
					</select></label>
					<AdminSortSelect options={sortOptions} value={result?.sort ?? sort} onChange={(value) => update({ sort: value, offset: '' })}/>
				</div>
				<AdminSecondaryFilters count={[availability, openWindow, !institutionScope && institutionId, sectionId, gameId, gameVersionId, designatedPayor, pricingFilter].filter(Boolean).length}>
					<div className="assignment-list-filter-controls">
						<label className="status-filter">Availability<select onChange={(event) => update({ availability: event.target.value, offset: '' })} value={availability}>
							<option value="">Any availability</option>
							{Object.entries(availabilityLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
						</select></label>
						<label className="status-filter">Payer<select aria-label="Payer" value={designatedPayor}
							onChange={(event) => update({ designatedPayor: event.target.value, offset: '' })}>
							<option value="">All payers</option><option value="student">Student</option><option value="institution">Institution</option>
						</select></label>
						<label className="status-filter">Pricing<select aria-label="Pricing" value={pricingFilter}
							onChange={(event) => update({ pricing: event.target.value, offset: '' })}>
							<option value="">All pricing</option><option value="missing">Needs pricing</option><option value="complete">Price set</option>
						</select></label>
					</div>
					<div className="assignment-list-filter-controls assignment-list-record-filters">
						{!institutionScope && <AdminRecordPicker clearable emptyLabel="All institutions" kind="institutions" label="Institution" value={institutionId}
							onChange={(record) => update({ institutionId: record?.id ?? '', sectionId: '', offset: '' })}/>}
						<AdminRecordPicker clearable emptyLabel="All sections" institutionId={institutionId} kind="sections" label="Section" value={sectionId}
							onChange={(record) => update({ sectionId: record?.id ?? '', offset: '' })}/>
						<AdminRecordPicker clearable emptyLabel="All games" kind="games" label="Game" value={gameId} selectedLabel={game?.id === gameId ? game.title : undefined}
							onChange={(record) => update({ gameId: record?.id ?? '', gameVersionId: '', offset: '' })}/>
						{gameId && <label className="status-filter">Version<select aria-label="Version" disabled={!gameVersions} value={gameVersionId}
							onChange={(event) => update({ gameVersionId: event.target.value, offset: '' })}>
							<option value="">All versions</option>
							{gameVersions?.map((version) => <option key={version.id} value={version.id}>{version.publisherVersion}</option>)}
						</select></label>}
					</div>
				</AdminSecondaryFilters>
				{hasFilters && <div className="admin-filter-chips">
					{[
						['availability', availability && availabilityLabels[availability as keyof typeof availabilityLabels]],
						['designatedPayor', designatedPayor && (designatedPayor === 'student' ? 'Student pays' : 'Institution pays')],
						['pricing', pricingFilter && (pricingFilter === 'missing' ? 'Needs pricing' : 'Price set')],
						['openWindow', openWindow && 'Open or upcoming windows'],
						['institutionId', !institutionScope && institutionId && 'Institution'],
						['sectionId', sectionId && 'Section'],
						['gameId', gameId && (game?.id === gameId ? game.title : 'Game')],
						['gameVersionId', gameVersionId && 'Version'],
					].map(([key, label]) => label && typeof key === 'string' && <button type="button" key={key}
						onClick={() => update({ [key]: '', offset: '', ...(key === 'gameId' && { gameVersionId: '' }), ...(key === 'institutionId' && { sectionId: '' }) })}>
						{label} ×
					</button>)}
					<Button size="sm" type="button" variant="ghost" onClick={() => update({
						q: '', state: '', availability: '', institutionId: '', sectionId: '', gameId: '', gameVersionId: '', designatedPayor: '', pricing: '', openWindow: '', offset: '',
					})}>Clear filters</Button>
				</div>}
				{(sectionId || gameId) && <div className="assignment-list-scope">
					{gameId && <Link to={'/games/' + gameId + '?tab=availability'}>Game availability <ExternalLink aria-hidden="true" size={13}/></Link>}
					{sectionId && <Link state={fromHere} to={sectionGamesPath(sectionId)}>Open section listings <ExternalLink aria-hidden="true" size={13}/></Link>}
				</div>}
			</div>
			<AdminTablePagination offset={result?.offset ?? offset} limit={result?.limit ?? pageSize} requestedLimit={pageSize} total={totalItemCount} loading={isLoading || Boolean(error)}
				onOffset={(value) => update({ offset: value ? String(value) : '' })}
				onLimit={(value) => update({ limit: String(value), offset: '' })} ready={Boolean(result)}>
				<div className="table-frame">
					<AdminListStatus loading={isLoading} rowCount={result?.sectionGameListingList.length} label="section games" error={error} onRetry={() => setReloadKey((current) => current + 1)}/>
					{!isLoading && !error && result?.sectionGameListingList.length === 0 && <div className="empty-state">
						<div className="empty-mark"><Gamepad2 aria-hidden="true" size={20}/></div>
						<strong>{hasFilters ? 'No matching section games' : 'No section games'}</strong>
						<p>{hasFilters ? 'Try another search or clear the filters.' : 'Add a game to make it available to a section.'}</p>
					</div>}
					{result && result.sectionGameListingList.length > 0 && <>
						<div className="assignment-list-columns">
							{sortHeading('Game', 'game')}
							{sortHeading(institutionScope ? 'Section' : 'Section and institution', 'section')}
							{sortHeading('Price and license', 'price')}
							{sortHeading('Availability starts', 'start')}
						</div>
						<ul aria-label="Section games" className="assignment-list">
							{result.sectionGameListingList.map((listing) => <SectionGameListingRow sectionGameListing={listing} key={listing.id} hideInstitution={Boolean(institutionScope)}/>)}
						</ul>
					</>}
				</div>
			</AdminTablePagination>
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
	title = 'Assign a game',
	description,
	existingListing,
	initialTerms = existingListing,
	initialSectionId,
	fixedSection,
	fixedCourseId,
	overlapHelp,
	initialGameVersionId,
	gameId,
	institutionId,
	onCancel,
	onSubmit,
}: {
	title?: string;
	description?: string;
	existingListing?: SectionGameListing;
	initialTerms?: SectionGameListing;
	initialSectionId: string;
	fixedSection?: Section;
	fixedCourseId?: string;
	overlapHelp?: ReactNode;
	initialGameVersionId: string;
	gameId?: string;
	institutionId: string;
	onCancel: () => void;
	onSubmit: (input: SectionGameListingFormInput) => Promise<void>;
}) {
	const [section, setSection] = useState<Section>();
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
	const [dirty, setDirty] = useState(false);
	const selectedSection = fixedSection ?? (section?.id === sectionId ? section : undefined);
	const courseList = selectedSection?.courseList ?? [];
	const selectedCourse = fixedCourseId || courseList.length !== 1
		? courseList.find((course) => course.id === (fixedCourseId ?? courseId))
		: courseList[0];
	const selectedGameVersion = gameVersionList.find((version) => version.id === gameVersionId);

	useEffect(() => {
		const controller = new AbortController();
		getAllAdminGameVersions(controller.signal)
			.then((allVersions) => {
				const gameVersions = allVersions.filter((version) => (!gameId || version.gameId === gameId)
					&& (!gameVersionSupportSuffix(version) || version.id === existingListing?.gameVersionId));
				if (controller.signal.aborted) return;
				setGameVersionList(gameVersions);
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
	}, [existingListing?.gameVersionId, fixedSection, gameId, initialGameVersionId]);

	useEffect(() => {
		if (!sectionId || selectedSection) return;
		const controller = new AbortController();
		void getSection(sectionId, controller.signal).then((value) => {
			if (!controller.signal.aborted) setSection(value);
		}).catch((requestError: unknown) => {
			if (!controller.signal.aborted) setError(requestError instanceof Error ? requestError.message : 'Section could not be loaded.');
		});
		return () => controller.abort();
	}, [sectionId, selectedSection]);

	const [review, setReview] = useState<(() => Promise<void>)>();
	const backToEditRef = useRef<HTMLButtonElement>(null);
	const submitRef = useRef<HTMLButtonElement>(null);
	const scheduled = Date.parse(publishedAt) > Date.now();
	const reviewAction = existingListing ? 'Save listing changes' : scheduled ? 'Schedule listing' : 'Publish listing';
	let submitHelp: string | undefined;
	if (isLoading) submitHelp = 'Loading game versions…';
	else if (!sectionId) submitHelp = 'Choose a section to continue.';
	else if (!selectedSection) submitHelp = error ? undefined : 'Loading section details…';
	else if (!selectedCourse && fixedCourseId) submitHelp = 'This course is no longer linked to the section.';
	else if (!selectedCourse) submitHelp = courseList.length ? 'Select a course to continue.' : 'Link a course to this section before saving.';
	else if (!selectedGameVersion) submitHelp = gameVersionList.length ? 'Select a game version to continue.' : 'No game versions are available.';

	useEffect(() => {
		if (!review) return;
		backToEditRef.current?.closest('.scholark-modal-content')?.scrollTo({ top: 0 });
		backToEditRef.current?.focus({ preventScroll: true });
	}, [review]);

	function returnToEdit() {
		setReview(undefined);
		requestAnimationFrame(() => submitRef.current?.focus());
	}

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
		<Modal title={review ? 'Review section game listing' : title} description={description} className="section-listing-modal" closeLabel="Close section game editor"
			onClose={review ? returnToEdit : onCancel} busy={isSaving} discard={dirty && !review ? discardEdits : undefined}>
			<form className="institution-form section-game-listing-form" hidden={Boolean(review)} onChange={() => setDirty(true)} onSubmit={handleSubmit}>
				<section className="section-listing-group">
					<h3>Assignment</h3>
					<div className="institution-form-fields">
						<AdminRecordPicker activeOnly required={!fixedSection} disabled={Boolean(fixedSection)} emptyLabel="Choose a section" institutionId={institutionId}
							kind="sections" label="Section" value={sectionId} selectedLabel={selectedSection?.name ?? (sectionId === initialSectionId ? initialTerms?.sectionName : undefined)} onChange={(record) => {
								setDirty(true);
								setSection(record?.section);
								setSectionId(record?.id ?? '');
								setCourseId('');
							}}/>
						<label><FormFieldLabel>Game version</FormFieldLabel><select disabled={isLoading} onChange={(event) => {
							setGameVersionId(event.target.value);
							setCustomizationId('');
						}} required value={gameVersionId}>
							<option disabled value="">Select a game version</option>
							{gameVersionList.map((version) => <option key={version.id} value={version.id}>{version.gameTitle} · {version.publisherVersion}{gameVersionSupportSuffix(version)}</option>)}
						</select></label>
						{selectedGameVersion && (selectedGameVersion.customizationList.length > 0 || customizationId) && <label>Game customization<select disabled={isLoading} onChange={(event) => setCustomizationId(event.target.value)} value={customizationId}>
							<option value="">Use default game configuration</option>
							{customizationId && !selectedGameVersion.customizationList.some((customization) => customization.id === customizationId) && <option value={customizationId}>Current customization unavailable</option>}
							{selectedGameVersion.customizationList.map((customization, index) => <option key={customization.id} value={customization.id}>{customizationOptionLabel(customization, index)}</option>)}
						</select></label>}
						{!fixedCourseId && courseList.length > 1 && <label><FormFieldLabel>Course</FormFieldLabel><select onChange={(event) => setCourseId(event.target.value)} required value={selectedCourse?.id ?? ''}>
							<option disabled value="">Select a course</option>
							{courseList.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
						</select></label>}
					</div>
					{(selectedSection || selectedGameVersion) && <div className="section-listing-context">
						{selectedSection && <span>Language <strong>{selectedSection.language}</strong></span>}
						{(fixedCourseId || courseList.length === 1) && selectedCourse && <span>Course <strong>{selectedCourse.name}</strong></span>}
						{selectedCourse && <span>Type <strong>{selectedCourse.courseType === 'game-based' ? 'Game-based' : 'Standard'}</strong></span>}
						{selectedGameVersion && <Link to={`/games/${selectedGameVersion.gameId}#game-version-${selectedGameVersion.id}`}>View version <ExternalLink aria-hidden="true" size={13}/></Link>}
					</div>}
				</section>
				<section className="section-listing-group">
					<h3>Pricing <small>USD</small></h3>
					<div className="institution-form-fields">
						<label>Who pays?<select onChange={(event) => setDesignatedPayor(event.target.value as SectionGameListing['designatedPayor'])} value={designatedPayor}>
							<option value="student">Student</option>
							<option value="institution">Institution</option>
						</select></label>
						{!isInstitutionPaid && <label><FormFieldLabel>Price per student</FormFieldLabel><input min="0.01" onChange={(event) => setPriceAmount(event.target.value)} required step="0.01" type="number" value={priceAmount}/></label>}
					</div>
					{isInstitutionPaid && <div className="institution-form-fields section-game-pricing-fields">
						<label><FormFieldLabel>Included licenses</FormFieldLabel><input min="0" onChange={(event) => setIncludedLicenseQuantity(event.target.value)} required step="1" type="number" value={includedLicenseQuantity}/></label>
						<label><FormFieldLabel>Package price</FormFieldLabel><input min="0" onChange={(event) => setIncludedLicenseAmount(event.target.value)} required step="0.01" type="number" value={includedLicenseAmount}/></label>
						<label><FormFieldLabel>Price per extra license</FormFieldLabel><input min="0" onChange={(event) => setAdditionalLicenseAmount(event.target.value)} required step="0.01" type="number" value={additionalLicenseAmount}/></label>
					</div>}
				</section>

				<section className="section-listing-group">
					<h3>License expiration</h3>
					<div className="institution-form-fields">
						<label><FormFieldLabel>Expires</FormFieldLabel><select required value={licenseMode ?? ''} onChange={(event) => setLicenseMode(event.target.value === 'fixed' ? 'fixed' : 'days')}>
							<option disabled value="">Choose an expiration type</option>
							<option value="days">After a set number of days</option>
							<option value="fixed">On a fixed date</option>
						</select></label>
						{licenseMode === 'days'
							? <label><FormFieldLabel>Days from license grant</FormFieldLabel><input min="1" onChange={(event) => setLicenseDurationDays(event.target.value)} required step="1" type="number" value={licenseDurationDays}/></label>
							: licenseMode === 'fixed' && <DateField label="License ends" value={licenseEndAt} onChange={(value) => { setLicenseEndAt(value); setDirty(true); }} min={publishedAt > startAt ? publishedAt : startAt} strictlyAfterMin required endDate help="Checkouts and redemptions close by this time."/>}
					</div>
				</section>

				<section className="section-listing-group">
					<h3>Availability</h3>
					<div className="institution-form-fields section-listing-date-fields">
						<DateField label="Starts" value={startAt} onChange={(value) => { setStartAt(value); setDirty(true); }} required/>
						<DateField label="Ends" value={endAt} onChange={(value) => { setEndAt(value); setDirty(true); }} min={startAt} strictlyAfterMin required endDate/>
						<DateField label="Publish at" value={publishedAt} onChange={(value) => { setPublishedAt(value); setDirty(true); }} clearable help="Leave blank for a draft."/>
					</div>
				</section>

				<footer className="admin-editor-footer">
					{error && <div className="institution-form-error" role="alert"><AlertCircle size={16}/><div>
						{error}
						{overlapHelp && error.includes('windows may not overlap') && <div>{overlapHelp}</div>}
					</div></div>}
					{submitHelp && <p className="admin-editor-help" id="section-listing-submit-help" role="status">{submitHelp}</p>}
					<div className="institution-form-actions">
						<Button disabled={isSaving} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
						<Button ref={submitRef} aria-describedby={submitHelp ? 'section-listing-submit-help' : undefined}
							disabled={isSaving || isLoading || !selectedSection || !selectedCourse || !selectedGameVersion} size="sm" type="submit">
							<Check size={14}/>{isSaving ? 'Saving…' : existingListing ? 'Review changes' : publishedAt ? 'Review publication' : 'Create draft'}
						</Button>
					</div>
				</footer>
			</form>
			{review && <div className="admin-listing-review section-listing-review">
				{existingListing && <AdminReviewChanges fields={[
					['Version', existingListing.publisherVersion, selectedGameVersion?.publisherVersion],
					['Payer', existingListing.designatedPayor, designatedPayor],
					['Price per student', existingListing.price && formatPrice(existingListing.price), !isInstitutionPaid ? formatPrice(usdPrice(priceAmount)) : undefined],
					['Included licenses', existingListing.includedLicenseQuantity?.toString(), isInstitutionPaid ? includedLicenseQuantity : undefined],
					['Package price', existingListing.includedLicensePrice && formatPrice(existingListing.includedLicensePrice), isInstitutionPaid ? formatPrice(usdPrice(includedLicenseAmount)) : undefined],
					['Extra license', existingListing.additionalLicensePrice && formatPrice(existingListing.additionalLicensePrice), isInstitutionPaid ? formatPrice(usdPrice(additionalLicenseAmount)) : undefined],
					['License expiration', formatLicenseTerms(existingListing), formatLicenseTerms(licenseMode === 'fixed' ? { licenseEndAt } : { licenseDurationDays: Number(licenseDurationDays) })],
					['Starts', formatDate(existingListing.startAt), formatDate(startAt)],
					['Ends', formatDate(existingListing.endAt), formatDate(endAt)],
					['Publication', formatDate(existingListing.publishedAt), formatDate(publishedAt)],
				]}/>}
				<section className="admin-listing-panel" aria-labelledby="section-listing-review-assignment">
					<h3 id="section-listing-review-assignment">Assignment</h3>
					<dl className="admin-listing-review-facts">
						<div><dt>Section</dt><dd>{selectedSection?.name}</dd></div>
						<div><dt>Course</dt><dd>{selectedCourse?.name}</dd></div>
						<div><dt>Game version</dt><dd>{selectedGameVersion?.gameTitle} · {selectedGameVersion?.publisherVersion}</dd></div>
					</dl>
				</section>
				<section className="admin-listing-panel" aria-labelledby="section-listing-review-pricing">
					<h3 id="section-listing-review-pricing">Pricing and license terms</h3>
					<dl className="admin-listing-review-facts">
						<div><dt>Payer</dt><dd>{isInstitutionPaid ? 'Institution' : 'Student'}</dd></div>
						{isInstitutionPaid ? <>
							<div><dt>Included licenses</dt><dd>{includedLicenseQuantity}</dd></div>
							<div><dt>Package price</dt><dd>{formatPrice(usdPrice(includedLicenseAmount))}</dd></div>
							<div><dt>Price per extra license</dt><dd>{formatPrice(usdPrice(additionalLicenseAmount))}</dd></div>
						</> : <div><dt>Price per student</dt><dd>{formatPrice(usdPrice(priceAmount))}</dd></div>}
						<div><dt>License expiration</dt><dd>{licenseMode === 'fixed' ? formatLicenseTerms({ licenseEndAt }) : `${formatLicenseTerms({ licenseDurationDays: Number(licenseDurationDays) })} from license grant`}</dd></div>
					</dl>
					{existingListing && <p className="public-listing-help">Existing licenses, grades, and codes retain their original terms.</p>}
				</section>
				<section className="admin-listing-panel" aria-labelledby="section-listing-review-schedule">
					<h3 id="section-listing-review-schedule">Availability and publication</h3>
					<dl className="admin-listing-review-facts">
						<div><dt>Starts</dt><dd>{formatDate(startAt)}</dd></div>
						<div><dt>Ends</dt><dd>{formatDate(endAt)}</dd></div>
						<div><dt>Publication</dt><dd>{publishedAt ? <>
							<span>{scheduled ? 'Scheduled' : 'Published'}</span><small>{formatDate(publishedAt)}</small>
						</> : <><span>Draft</span><small>New acquisitions are disabled.</small></>}</dd></div>
					</dl>
				</section>
				<footer className="admin-editor-footer">
					<div className="scholark-modal-actions">
						<Button ref={backToEditRef} size="sm" type="button" variant="outline" onClick={returnToEdit}>Back to edit</Button>
						<Button size="sm" type="button" onClick={() => void review()}>{reviewAction}</Button>
					</div>
				</footer>
			</div>}
		</Modal>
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

export function SectionGameListingRow({ sectionGameListing: listing, sectionContext, hideInstitution }: {
	sectionGameListing: SectionGameListing;
	sectionContext?: { courseName?: string };
	hideInstitution?: boolean;
}) {
	const { fromHere } = useEducationNavigation();
	const href = '/section-game-listings/' + listing.id;
	const publication = listingPublication(listing);
	const institutionPays = listing.designatedPayor === 'institution';
	const pricingLabel = institutionPays
		? listing.includedLicenseQuantity != null && listing.includedLicensePrice && listing.additionalLicensePrice
			? `${formatPrice(listing.includedLicensePrice)} for ${listing.includedLicenseQuantity} licenses`
			: undefined
		: listing.price && `${formatPrice(listing.price)} per student`;
	const window = `${assignmentDateFormat.format(new Date(listing.startAt))} – ${assignmentDateFormat.format(new Date(listing.endAt))}`;

	const actions = <div aria-label={`Actions for ${listing.gameTitle}`} className="assignment-list-actions" role="group">
		{!listing.revisionOf && <Link state={fromHere} to={href + '?action=edit'}>Edit listing</Link>}
		<Link state={fromHere} to={href + '#section-game-users-title'}>View users</Link>
		{institutionPays && !listing.revisionOf && <Link state={fromHere} to={href + '#section-game-acquisition-code-title'}>Generate code</Link>}
	</div>;

	return (
		<li className="assignment-list-row">
			<div className="assignment-list-game">
				<Link state={fromHere} to={href}>{listing.gameTitle}</Link>
				<small>Version {listing.publisherVersion}{gameVersionSupportSuffix(listing)}</small>
				{sectionContext && <small>{listing.publisher.name} · {listing.language}</small>}
				{sectionContext?.courseName && <small>{sectionContext.courseName}</small>}
			</div>
			{!sectionContext && <div className="assignment-list-section">
				<Link state={fromHere} to={sectionGamesPath(listing.sectionId, listing.courseId)}>{listing.sectionName}</Link>
				{!hideInstitution && <Link className="assignment-institution" state={fromHere} to={institutionGameListingsPath(listing.institution.id)}>{listing.institution.name}</Link>}
			</div>}
			<div className="assignment-list-access">
				<strong>{institutionPays ? 'Institution pays' : 'Student pays'}</strong>
				<small>{pricingLabel ?? 'Needs pricing'}</small>
				{institutionPays && pricingLabel && <small>{formatPrice(listing.additionalLicensePrice)} per extra license</small>}
				<small>License {formatLicenseTerms(listing)}</small>
			</div>
			<div className="assignment-list-status">
				<span className={'listing-state state-' + publication.style}>{publication.label}</span>
				<ListingAvailability availability={listing.availability} gameId={listing.gameId} versionId={listing.gameVersionId} listingPath={href}/>
				<small>{window}</small>
				{publication.style === 'scheduled' && listing.publishedAt && Date.parse(listing.publishedAt) > Date.parse(listing.startAt) &&
					<small>Publishes {assignmentDateFormat.format(new Date(listing.publishedAt))}</small>}
			</div>
			{sectionContext ? actions : <details className="listing-row-menu" onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
			}} onKeyDown={(event) => {
				if (event.key === 'Escape') {
					event.currentTarget.open = false;
					event.currentTarget.querySelector('summary')?.focus();
				}
			}}>
				<summary aria-label={`Actions for ${listing.gameTitle} in ${listing.sectionName}`}>•••</summary>
				{actions}
			</details>}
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
		getSectionGameListing(id, controller.signal, false)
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

	const listing = detail?.sectionGameListing;
	const institutionPath = listing && institutionGameListingsPath(listing.institution.id);
	const [backPathname, backQuery] = back?.path.split('?') ?? [];
	const returnsToInstitution = Boolean(institutionPath && backPathname === institutionPath.split('?')[0] && new URLSearchParams(backQuery).get('tab') === 'section-games');
	const backPath = back?.path ?? availabilityPath ?? (listing ? sectionGamesPath(listing.sectionId, listing.courseId) : '/section-game-listings');
	let backLabel = 'Back to section listings';
	if (returnsToInstitution) backLabel = 'Back to institution';
	else if (backPath === availabilityPath) backLabel = 'Back to availability';
	else if (backPath.startsWith('/sections/')) backLabel = 'Back to section';
	else if (backPath.startsWith('/billing/reports')) backLabel = 'Back to acquisition reports';
	else if (backPath.startsWith('/billing/acquisitions/')) backLabel = 'Back to acquisition';

	return (
		<section className="page-content education-page" aria-labelledby="page-title">
			<nav aria-label="Education navigation" className="education-return-links">
				<Link className="back-link" state={back?.state ?? state?.gameNavigationState} to={backPath}><ArrowLeft aria-hidden="true" size={15}/> {backLabel}</Link>
			</nav>
			{error && <div className="detail-error" role="alert"><AlertCircle size={18}/>{error}</div>}
			{!error && !detail && <div className="detail-loading" role="status">Loading section game...</div>}
			{detail && <SectionGameListingDetails key={detail.sectionGameListing.id} {...detail}/>}
		</section>
	);
}

const discardEdits = { message: 'Discard your unsaved changes?', keepLabel: 'Keep editing', discardLabel: 'Discard changes' };

function SectionGameListingDetails({ sectionGameListing: initialSectionGameListing }: SectionGameListingDetail) {
	const { fromHere } = useAdminNavigation();
	const [sectionGameListing, setSectionGameListing] = useState(initialSectionGameListing);
	const [section, setSection] = useState<Section>();
	const { sectionId, courseId } = sectionGameListing;
	const linkedCourse = section?.id === sectionId ? section.courseList.find(({ id }) => id === courseId) : undefined;

	useEffect(() => {
		if (!courseId) return;
		const controller = new AbortController();
		void getSection(sectionId, controller.signal).then((value) => {
			if (!controller.signal.aborted) setSection(value);
		}).catch(() => undefined);
		return () => controller.abort();
	}, [sectionId, courseId]);
	const licenses = useListingRecordPage(sectionGameListing.id, 'licenses');
	const codes = useListingRecordPage(sectionGameListing.id, 'codes');
	const userList = licenses.page?.items ?? [];
	const codeList = codes.page?.items ?? [];
	const [selected, setSelected] = useState<string[]>([]);
	const [newEndAt, setNewEndAt] = useState('');
	const [extensionOpen, setExtensionOpen] = useState(false);
	const [isExtending, setExtending] = useState(false);
	const [extensionError, setExtensionError] = useState('');
	const userSearchRef = useRef<HTMLInputElement>(null);

	async function extend(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setExtending(true);
		setExtensionError('');
		try {
			const endAt = new Date(newEndAt).toISOString();
			await extendAdminSectionGameLicenses(sectionGameListing.id, selected, endAt);
			licenses.refresh();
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
	const publication = listingPublication(sectionGameListing);
	const [isEditing, setEditing] = useState(() => !sectionGameListing.revisionOf && new URLSearchParams(window.location.search).get('action') === 'edit');
	const [notice, setNotice] = useState('');
	const institutionPaid = sectionGameListing.designatedPayor === 'institution';
	const canGenerateCode = institutionPaid && !sectionGameListing.revisionOf;
	const versionPath = '/games/' + sectionGameListing.gameId + '#game-version-' + sectionGameListing.gameVersionId;
	const now = Date.now();
	return (
		<>
			<header className="detail-heading section-listing-detail-heading education-record-heading">
				<div className="detail-mark"><Gamepad2 aria-hidden="true" size={22}/></div>
				<div>
					<EducationBreadcrumb current={sectionGameListing.gameTitle} items={[
						{ label: sectionGameListing.institution.name, path: institutionGameListingsPath(sectionGameListing.institution.id) },
						...(linkedCourse ? [{ label: linkedCourse.name, path: '/courses/' + linkedCourse.id }] : []),
						{ label: sectionGameListing.sectionName, path: sectionGamesPath(sectionId, linkedCourse?.id) },
					]}/>
					<h1 id="page-title">{sectionGameListing.gameTitle}
						<Link className="section-listing-detail-version" to={versionPath} aria-label={'Game version ' + sectionGameListing.publisherVersion}>
							{sectionGameListing.publisherVersion}<ExternalLink aria-hidden="true" size={13}/>
						</Link>
					</h1>
					{gameVersionSupportSuffix(sectionGameListing) && <p className="section-listing-detail-note">{gameVersionSupportSuffix(sectionGameListing).replace(/^\s*·\s*/, '')}</p>}
				</div>
				<div className="section-listing-detail-actions">
					<span className={'listing-state state-' + publication.style}>{publication.label}</span>
					<ListingAvailability availability={sectionGameListing.availability} gameId={sectionGameListing.gameId} versionId={sectionGameListing.gameVersionId}/>
					{!sectionGameListing.revisionOf && <Button onClick={() => setEditing(true)} size="sm" type="button" variant="outline"><Pencil size={14}/> Edit listing</Button>}
				</div>
			</header>
			<nav aria-label="Listing details" className="institution-detail-tabs">
				<FragmentLink targetId="section-game-users-title">Licenses</FragmentLink>
				<FragmentLink targetId="section-game-acquisition-code-title">Acquisition codes</FragmentLink>
			</nav>
			{notice && <p className="section-listing-notice" role="status">{notice}</p>}
			{isEditing && <SectionGameListingForm title="Edit section game listing" description={sectionGameListing.sectionName}
				existingListing={sectionGameListing}
				initialSectionId={sectionGameListing.sectionId}
				initialGameVersionId={sectionGameListing.gameVersionId}
				institutionId=""
				onCancel={() => setEditing(false)}
				onSubmit={async (input) => {
					await updateAdminSectionGameListing(sectionGameListing.id, { ...input, expectedRevision: sectionGameListing.editRevision });
					const detail = await getSectionGameListing(sectionGameListing.id, undefined, false);
					const listing = detail.sectionGameListing;
					setSectionGameListing(listing);
					setSelected([]);
					setNotice('Listing updated.');
					setEditing(false);
				}}
			/>}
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
					<h2 id="section-game-users-title" tabIndex={-1}>Licenses <span className="section-listing-count">{licenses.page?.totalItemCount ?? '—'}</span></h2>
				</div>
				<div className="section-listing-license-tools">
					<label className="admin-list-search">Search licenses<input placeholder="Name or email" ref={userSearchRef} type="search" value={licenses.search} onChange={(event) => licenses.setSearch(event.target.value)}/></label>
					<Button disabled={!selected.length || selected.length > 100} onClick={(event) => {
						event.currentTarget.focus();
						setNewEndAt('');
						setExtensionError('');
						setExtensionOpen(true);
					}} size="sm" type="button">{selected.length ? `Extend selected licenses (${selected.length})` : 'Extend licenses'}</Button>
				</div>
				<AdminListStatus loading={licenses.loading} rowCount={licenses.page ? userList.length : undefined} error={licenses.error} label="licenses" onRetry={licenses.refresh}/>
				{userList.length > 0 && <>
					{selected.length > 100 && <p role="status">Select up to 100 licenses at a time.</p>}
					<div className="section-game-user-table">
						<table>
							<thead><tr><th scope="col">Select</th><th scope="col">Learner</th><th scope="col">Starts</th><th scope="col">Ends</th></tr></thead>
							<tbody>{userList.map((user) => <tr key={user.licenseId}>
								<td><input aria-label={`Select ${user.email}`} type="checkbox" checked={selected.includes(user.licenseId)} disabled={isExtending} onChange={(event) => setSelected(event.target.checked ? [...selected, user.licenseId] : selected.filter((id) => id !== user.licenseId))}/></td>
								<th scope="row" className="section-listing-learner">
									<strong>{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</strong>
									{(user.firstName || user.lastName) && <span>{user.email}</span>}
								</th><td>{formatDate(user.licenseStartAt)}</td><td>{formatDate(user.licenseEndAt)}</td>
							</tr>)}</tbody>
						</table>
					</div>
				</>}
				{!licenses.loading && !licenses.error && !userList.length && <p className="section-listing-empty">{licenses.search ? 'No matching licenses.' : 'No users have acquired this section game.'}</p>}
				<ListingRecordPager resource={licenses}/>
				{extensionOpen && <Modal title="Extend selected licenses" description={`${selected.length} selected`} closeLabel="Close license editor"
					className="admin-compact-modal" busy={isExtending} discard={newEndAt ? discardEdits : undefined} onClose={() => setExtensionOpen(false)}>
					<form className="compact-edit-form" onSubmit={extend}>
						<DateField label="New license end" value={newEndAt} onChange={setNewEndAt} required endDate/>
						{extensionError && <p role="alert">{extensionError}</p>}
						<div className="scholark-modal-actions">
							<Button disabled={isExtending} onClick={(event) => event.currentTarget.closest('dialog')?.requestClose()} size="sm" type="button" variant="outline">Cancel</Button>
							<Button disabled={isExtending} size="sm" type="submit">{isExtending ? 'Extending…' : 'Extend licenses'}</Button>
						</div>
					</form>
				</Modal>}
			</section>
			<section className="detail-section section-listing-panel" aria-labelledby="section-game-acquisition-code-title">
				<div className="admin-panel-heading">
					<h2 id="section-game-acquisition-code-title" tabIndex={-1}>Acquisition codes <span className="section-listing-count">{codes.page?.totalItemCount ?? '—'}</span></h2>
				</div>
				{!canGenerateCode && <p className="section-listing-detail-note">{sectionGameListing.revisionOf
					? 'This listing shows previous terms and their existing codes.'
					: 'Code generation is available for institution-funded listings.'}</p>}
				{canGenerateCode && <GenerateListingAcquisitionCode sectionGameListingId={sectionGameListing.id}
					description={`${sectionGameListing.gameTitle} · ${sectionGameListing.sectionName}`} onGenerated={async () => codes.refresh()}/>}
				<label className="admin-list-search">Search acquisition codes<input placeholder="Code or suffix" type="search" value={codes.search}
					onChange={(event) => codes.setSearch(event.target.value)}/></label>
				<AdminListStatus loading={codes.loading} rowCount={codes.page ? codeList.length : undefined} error={codes.error} label="acquisition codes" onRetry={codes.refresh}/>
				{codeList.length ? <div className="table-frame acquisition-code-table-frame">
					<EducationTable label="Listing acquisition codes" records={codeList} getId={(code) => code.id} columns={[
						{
							label: 'Code', cell: (code) => {
								const display = getAcquisitionCodeDisplay(code);
								return <div className="acquisition-table-cell">
									<Link className="education-record-link" state={{ adminBack: { ...fromHere.adminBack, path: `${fromHere.adminBack.path.split('#')[0]}#section-game-acquisition-code-title` } }}
										to={`/acquisition-codes/${code.id}`}>{display.fullCode ? <code>{display.fullCode}</code> : display.label}</Link>
									{!display.fullCode && <small>{display.invitation ? 'Recipient-specific link' : 'Full code unavailable'}</small>}
								</div>;
							},
						},
						{
							label: 'Status', cell: (code) => {
								const status = code.revokedAt ? 'revoked' : Date.parse(code.expiresAt) <= now ? 'expired' : 'active';
								return <span className={`acquisition-status is-${status}`}>{status}</span>;
							},
						},
						{ label: 'Valid through', cell: (code) => <time dateTime={code.expiresAt}>{formatDate(code.expiresAt)}</time> },
						{ label: 'Redeemed', cell: (code) => code.usedCount.toLocaleString() },
					]}/>
				</div> : !codes.loading && !codes.error && <p className="section-listing-empty">{codes.search ? 'No matching codes.' : 'No codes assigned.'}</p>}
				<ListingRecordPager resource={codes}/>
			</section>
		</>
	);
}

function useListingRecordPage<Kind extends 'licenses' | 'codes'>(id: string, kind: Kind) {
	const { search, setSearch, offset, setOffset, limit, setLimit } = useEducationListFilters(kind + '-');
	const query = useDebouncedSearch(search);
	const pending = search.trim() !== query;
	const [revision, setRevision] = useState(0);
	const [page, setPage] = useState<AdminListPage<Awaited<ReturnType<typeof getSectionListingRecords<Kind>>>>>();
	const [error, setError] = useState<string>();
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (pending) return;
		const controller = new AbortController();
		setLoading(true);
		setError(undefined);
		void getSectionListingRecords(id, kind, query, offset, limit, controller.signal)
			.then((result) => { if (!controller.signal.aborted) setPage({ ...result, offset, limit }); })
			.catch((cause: Error) => { if (!controller.signal.aborted) setError(cause.message); })
			.finally(() => { if (!controller.signal.aborted) setLoading(false); });
		return () => controller.abort();
	}, [id, kind, limit, offset, pending, query, revision]);

	return { search, setSearch, limit, setLimit, setOffset, page, loading: loading || pending, error, refresh: () => setRevision((value) => value + 1) };
}

function ListingRecordPager({ resource }: { resource: ReturnType<typeof useListingRecordPage> }) {
	const { page, limit, setLimit, setOffset, loading, error } = resource;
	return page && (page.totalItemCount > 0 || page.offset > 0) ? <AdminTablePagination offset={page.offset} limit={page.limit}
		requestedLimit={limit} total={page.totalItemCount} onOffset={setOffset} onLimit={setLimit} loading={loading || Boolean(error)}/> : null;
}
