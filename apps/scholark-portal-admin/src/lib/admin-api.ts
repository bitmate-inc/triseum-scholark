const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
export const apiBaseUrl = (configuredApiBaseUrl || '/api/v1').replace(/\/+$/, '');
const apiBase = apiBaseUrl;
export const adminSessionExpiredEvent = 'scholark-admin-session-expired';

async function adminFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
	const response = await globalThis.fetch(input, init);
	if (response.status === 401 && typeof window !== 'undefined') {
		window.dispatchEvent(new Event(adminSessionExpiredEvent));
	}
	return response;
}

const optionPageSize = 100;

async function collectOptions<T>(load: (offset: number) => Promise<{ items: T[]; total: number }>): Promise<T[]> {
	const items: T[] = [];
	let total: number;
	do {
		const page = await load(items.length);
		if (!page.items.length) break;
		items.push(...page.items);
		total = page.total;
	} while (items.length < total);
	return items;
}

export interface Institution {
	description?: string;
	id: string;
	name: string;
	slug: string;
	status: 'active' | 'inactive';
	summary?: string;
	websiteUrl?: string;
}

export interface InstitutionListResponse {
	institutionList: Institution[];
	totalItemCount: number;
}

export interface CreateInstitutionInput {
	description?: string;
	name: string;
	slug: string;
	summary?: string;
	websiteUrl?: string;
}

export type UpdateInstitutionInput = Partial<CreateInstitutionInput> & { status?: Institution['status'] };

export interface Section {
	code: string;
	courseList: Pick<Course, 'code' | 'courseType' | 'id' | 'name' | 'slug'>[];
	description?: string;
	id: string;
	institution: Institution;
	instructorList: { id: string; name: string; slug: string }[];
	language: string;
	name: string;
	slug: string;
	status: 'active' | 'inactive';
	summary?: string;
	taxonomyTermList: { id: string; label: string; slug: string; type: string }[];
}

export interface SectionListResponse {
	sectionList: Section[];
	totalItemCount: number;
}

export interface CreateSectionInput {
	code: string;
	courseIdList: string[];
	description?: string;
	institutionId: string;
	instructorIdList: string[];
	language: string;
	name: string;
	slug: string;
	summary?: string;
	taxonomyTermIdList: string[];
}

export type UpdateSectionInput = Partial<CreateSectionInput> & { status?: Section['status'] };

export interface Course {
	code: string;
	courseType: 'standard' | 'game-based';
	description?: string;
	id: string;
	institution: Institution;
	name: string;
	slug: string;
	status: 'active' | 'inactive';
	summary?: string;
}

export interface CourseListResponse {
	courseList: Course[];
	totalItemCount: number;
}

export interface CreateCourseInput {
	code: string;
	courseType: Course['courseType'];
	description?: string;
	institutionId: string;
	name: string;
	slug: string;
	summary?: string;
}

export type UpdateCourseInput = Partial<CreateCourseInput> & { status?: Course['status'] };

export type ListingAvailabilityState = 'draft' | 'scheduled' | 'live' | 'closed' | 'blocked';
export type AdminListingAvailability = { state: ListingAvailabilityState; reason?: string };

export interface SectionGameListing {
	availability?: AdminListingAvailability;
	editRevision: number;
	revisionOf?: string;
	courseId?: string;
	sectionId: string;
	sectionName: string;
	sectionSlug: string;
	customizationCreatedAt?: string;
	customizationId?: string;
	customizationPublishedAt?: string;
	designatedPayor: 'student' | 'institution';
	endAt: string;
	gameId: string;
	gamePublishedAt?: string;
	gameSlug: string;
	gameTitle: string;
	gameVersionId: string;
	includedLicenseQuantity?: number;
	id: string;
	institution: Pick<Institution, 'id' | 'name' | 'slug'>;
	language: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	courseType: string;
	price?: { currency: string; minorUnitAmount: number };
	includedLicensePrice?: AdminGameListingPrice;
	additionalLicensePrice?: AdminGameListingPrice;
	publisherVersion: string;
	supportedUntil?: string;
	publisher: { id: string; name: string; slug: string };
	publishedAt?: string;
	startAt: string;
}

export interface SectionGameListingUser {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
}

export interface SectionGameListingLicense extends SectionGameListingUser {
	licenseId: string;
	licenseStartAt: string;
	licenseEndAt: string;
}

export interface SectionGameListingCode {
	id: string;
	code?: string;
	codeSuffix: string;
	isEmailInvitation?: boolean;
	expiresAt: string;
	revokedAt?: string;
	usedCount: number;
}

export interface SectionGameListingDetail {
	sectionGameListing: SectionGameListing;
	userList: SectionGameListingLicense[];
	acquisitionCodeList: SectionGameListingCode[];
}

export interface SectionGameListingListResponse {
	sectionGameListingList: SectionGameListing[];
	totalItemCount: number;
}

export interface CreateAdminSectionGameListingInput {
	courseId?: string;
	sectionId: string;
	customizationId?: string;
	designatedPayor: 'student' | 'institution';
	endAt: string;
	gameVersionId: string;
	includedLicenseQuantity?: number;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	price?: AdminGameListingPrice;
	includedLicensePrice?: AdminGameListingPrice;
	additionalLicensePrice?: AdminGameListingPrice;
	publishedAt?: string;
	startAt: string;
}

export type UpdateAdminSectionGameListingInput = Omit<Partial<CreateAdminSectionGameListingInput>, 'customizationId' | 'includedLicenseQuantity' | 'price' | 'includedLicensePrice' | 'additionalLicensePrice' | 'licenseDurationDays' | 'licenseEndAt' | 'publishedAt'> & {
	expectedRevision?: number;
	customizationId?: string | null;
	includedLicenseQuantity?: number | null;
	price?: AdminGameListingPrice | null;
	includedLicensePrice?: AdminGameListingPrice | null;
	additionalLicensePrice?: AdminGameListingPrice | null;
	licenseDurationDays?: number | null;
	licenseEndAt?: string | null;
	publishedAt?: string | null;
};

export interface Instructor {
	id: string;
	name: string;
	slug: string;
}

export interface InstructorListItem extends Instructor {
	hasAccount: boolean;
}

export interface InstructorProfile extends Instructor {
	accountUser?: {
		email: string;
		firstName?: string;
		id: string;
		lastName?: string;
	};
	sectionList: {
		code: string;
		id: string;
		institution: Pick<Institution, 'id' | 'name' | 'slug'>;
		name: string;
		slug: string;
	}[];
	institutionList: Pick<Institution, 'id' | 'name' | 'slug'>[];
}

export interface InstructorInvitationDeliveryResult {
	expiresAt: string;
	invitationUrl?: string;
	message: string;
}

export interface InstructorListResponse {
	instructorList: InstructorListItem[];
	totalItemCount: number;
}

export interface CreateInstructorInput {
	sectionIdList: string[];
	institutionIdList: string[];
	name: string;
	slug: string;
}

export type UpdateInstructorInput = Partial<CreateInstructorInput>;

export interface Publisher {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
}

export interface PublisherProfile extends Publisher {
	memberList?: { id: string; email: string }[];
	gameList: {
		gameVersionList: {
			description?: string;
			id: string;
			publishedAt?: string;
			publisherVersion: string;
			supportedUntil?: string;
			runUrl?: string | null;
		}[];
		id: string;
		publishedAt?: string;
		slug: string;
		summary?: string;
		title: string;
	}[];
}

export interface PublisherListResponse {
	publisherList: Publisher[];
	totalItemCount: number;
}

export interface CreatePublisherInput {
	name: string;
	slug: string;
	websiteUrl?: string;
}

export type UpdatePublisherInput = Partial<CreatePublisherInput>;

export interface AdminGame {
	id: string;
	featured?: boolean;
	publishedAt?: string;
	publisher: Pick<Publisher, 'id' | 'name' | 'slug'>;
	slug: string;
	title: string;
}

export interface AdminGameProfile extends AdminGame {
	description?: string;
	summary?: string;
	versionList: {
		editRevision: number;
		customizationList: AdminGameCustomizationProfile[];
		description?: string;
		id: string;
		publishedAt?: string;
		progressStructure?: AdminGameProgressStructure;
		publisherVersion: string;
		supportedUntil?: string;
		runUrl?: string | null;
		publicListingList: {
			availability?: AdminListingAvailability;
			editRevision: number;
			available: boolean;
			endAt?: string;
			id: string;
			priceGroupList: AdminGameListingPriceGroup[];
			publishedAt?: string;
			startAt: string;
		}[];
	}[];
}

export interface AdminGameProgressMetricDefinition {
	key: string;
	label: string;
	pointsPossible?: number;
}

export interface AdminGameProgressSectionDefinition {
	sectionIndex: string;
	label: string;
	metricList: AdminGameProgressMetricDefinition[];
}

export interface AdminGameProgressStructure {
	eventMappings?: {
		eventType: string;
		eventSchemaVersion: number;
		sectionIndex: string;
		sectionPath?: string;
		matchPath?: string;
		matchValue?: string;
		complete?: boolean;
		metrics?: { key: string; path: string; aggregate: 'latest' | 'maximum' }[];
	}[];
	schemaVersion: number;
	sectionList: AdminGameProgressSectionDefinition[];
}

export interface AdminGameListResponse {
	gameList: AdminGame[];
	totalItemCount: number;
}

export interface AdminGameCustomizationProfile {
	createdAt: string;
	id: string;
	publishedAt?: string;
}

export interface AdminGameVersionOption {
	customizationList: AdminGameCustomizationProfile[];
	gameId: string;
	gameTitle: string;
	id: string;
	publisherVersion: string;
	supportedUntil?: string;
}

export interface CreateAdminGameInput {
	description?: string;
	featured: boolean;
	publishedAt?: string;
	publisherId: string;
	slug: string;
	summary?: string;
	title: string;
}

export type UpdateAdminGameInput = Partial<Omit<CreateAdminGameInput, 'publisherId' | 'publishedAt'>> & { publishedAt?: string | null };

export interface AdminGameListingPrice {
	currency: string;
	minorUnitAmount: number;
}

export interface AdminGameListingPriceGroupInput {
	languageList: string[];
	price: AdminGameListingPrice;
}

export interface AdminGameListingPriceGroup extends AdminGameListingPriceGroupInput {
	id: string;
}

export interface CreateAdminPublicGameListingInput {
	available: boolean;
	endAt?: string;
	gameVersionId: string;
	priceGroupList: AdminGameListingPriceGroupInput[];
	publishedAt?: string;
	startAt?: string;
}

export interface UpdateAdminPublicGameListingInput {
	gameVersionId?: string;
	expectedRevision?: number;
	available?: boolean;
	endAt?: string | null;
	priceGroupList?: AdminGameListingPriceGroupInput[];
	publishedAt?: string | null;
	startAt?: string;
}

export interface CreateAdminGameVersionInput {
	description?: string;
	publishedAt?: string;
	progressStructure?: AdminGameProgressStructure;
	publisherVersion: string;
	supportedUntil?: string;
	runUrl?: string | null;
}

export type UpdateAdminGameVersionInput = Partial<Omit<CreateAdminGameVersionInput, 'publishedAt' | 'progressStructure' | 'supportedUntil'>> & {
	expectedRevision?: number;
	publishedAt?: string | null;
	progressStructure?: AdminGameProgressStructure | null;
	eventMappings?: AdminGameProgressStructure["eventMappings"];
	supportedUntil?: string | null;
};

export interface AdminGameListing {
	availability?: AdminListingAvailability;
	section?: { id: string; name: string; slug: string; institutionName: string };
	available?: boolean;
	designatedPayor?: 'student' | 'institution';
	game: Pick<AdminGame, 'id' | 'slug' | 'title'>;
	gameVersion: { id: string; publisherVersion: string; supportedUntil?: string };
	id: string;
	includedLicenseQuantity?: number;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	listingType: 'public' | 'section';
	language?: string;
	courseType?: string;
	priceGroupList?: AdminGameListingPriceGroup[];
	price?: { currency: string; minorUnitAmount: number };
	publishedAt?: string;
	publisher: Pick<Publisher, 'id' | 'name' | 'slug'>;
	startAt?: string;
	endAt?: string;
}

export interface AdminGameListingListResponse {
	listingList: AdminGameListing[];
	totalItemCount: number;
}

export interface TaxonomyTerm {
	id: string;
	label: string;
	slug: string;
	type: 'category' | 'genre' | 'skill' | 'subject' | 'theme';
}

export type TaxonomyTermType = TaxonomyTerm['type'];

export interface CreateTaxonomyTermInput {
	label: string;
	slug: string;
	type: TaxonomyTermType;
}

export type UpdateTaxonomyTermInput = Partial<CreateTaxonomyTermInput>;

export interface TaxonomyTermListResponse {
	taxonomyTermList: TaxonomyTerm[];
	totalItemCount: number;
}

export interface AdminAccountUser {
	createdAt?: string;
	email: string;
	firstName?: string;
	id: string;
	isAdmin: boolean;
	lastName?: string;
	status: 'active' | 'pending';
}

export interface AdminAccountUserListResponse {
	userList: AdminAccountUser[];
	totalItemCount: number;
}

export interface AdminBillingAcquisition {
	publisherVersion?: string;
	sectionGameListingId?: string;
	sectionName?: string;
	institutionName?: string;
	launchBlocker?: string;
	createdAt?: string;
	gameTitle: string;
	id: string;
	licenseEndAt?: string;
	licenseStartAt?: string;
	mechanism: 'user_paid' | 'institution_funded' | 'complimentary';
	price: { currency: string; minorUnitAmount: number };
	userEmail: string;
	userName: string;
}

export interface AdminPublisherAcquisitionReport {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	institutionRevenueMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
}

export interface AdminInstitutionLicenseReport {
	currency?: string;
	institutionRevenueMinorUnitAmount: number;
	activeLicenseCount: number;
	sectionId: string;
	sectionName: string;
	codeIssuedCount: number;
	codeRedemptionCount: number;
	expiredLicenseCount: number;
	gameTitle: string;
	includedLicenseQuantity?: number;
	institutionFundedLicenseCount: number;
	institutionId: string;
	institutionName: string;
	listingId: string;
	publisherName: string;
	publisherVersion: string;
	supportedUntil?: string;
	scheduledLicenseCount: number;
	uniqueCodeRedeemerCount: number;
	uniqueLicenseeCount: number;
}

export interface AdminAcquisitionReport {
	institutionReportList: AdminInstitutionLicenseReport[];
	publisherReportList: AdminPublisherAcquisitionReport[];
}

export interface AdminAcquisitionEvent {
	actorName?: string;
	actorType: string;
	correlationId?: string;
	createdAt: string;
	eventType: string;
	id: string;
	metadata?: Record<string, unknown>;
	providerReference?: string;
	reason?: string;
}

export interface AdminBillingAcquisitionDetail extends AdminBillingAcquisition {
	userId: string;
	sectionGameListingId?: string;
	publicListingId?: string;
	gameId?: string;
	sectionName?: string;
	eventList: AdminAcquisitionEvent[];
	institutionName?: string;
	language?: string;
	license: { endAt: string; id: string; startAt: string; status: 'active' | 'expired' | 'scheduled' };
	courseType?: string;
	paymentAttempt?: {
		fulfilledAt?: string;
		id: string;
		status: AdminBillingPaymentAttempt['status'];
		stripeCheckoutSessionId?: string;
		stripePaymentIntentId?: string;
	};
	publisherVersion?: string;
	supportedUntil?: string;
	codeRedemption?: { codeId: string; codeMask: string; expiresAt: string; id: string; redeemedAt?: string };
}

export interface AdminBillingPaymentAttempt {
	acquisitionId?: string;
	createdAt?: string;
	fulfilledAt?: string;
	gameTitle: string;
	id: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	price: { currency: string; minorUnitAmount: number };
	status: 'pending' | 'fulfilled' | 'failed' | 'reconciliation_required';
	userEmail: string;
	userName: string;
}

export interface AdminBillingPaymentDetail extends AdminBillingPaymentAttempt {
	fulfillmentFailureMessage?: string;
	userId: string;
	sectionGameListingId?: string;
	publicListingId?: string;
	gameId?: string;
	stripeCheckoutSessionId?: string;
	stripePaymentIntentId?: string;
}

export async function getAdminPaymentAttempt(id: string, signal?: AbortSignal): Promise<AdminBillingPaymentDetail> {
	const response = await adminFetch(`${apiBase}/admin/billing/payment-attempts/${encodeURIComponent(id)}`, { credentials: 'include', signal });
	if (!response.ok) throw new Error(response.status === 404 ? 'Payment attempt not found.' : 'Payment attempt could not be loaded.');
	return await response.json() as AdminBillingPaymentDetail;
}

export interface AdminBillingLicense {
	createdAt?: string;
	endAt: string;
	gameTitle: string;
	id: string;
	startAt: string;
	status: 'active' | 'scheduled' | 'expired';
	userEmail: string;
	userName: string;
}

export interface AdminAcquisitionCodeRedemption {
	userId: string;
	id: string;
	redeemedAt?: string;
	userEmail: string;
	userName: string;
}

export interface AdminAcquisitionCode {
	sectionGameListingId?: string;
	sectionId?: string;
	sectionName?: string;
	code: string;
	codeSuffix?: string;
	fullCodeAvailable?: boolean;
	isEmailInvitation?: boolean;
	createdAt?: string;
	designatedPayor?: string;
	expiresAt: string;
	eventList: AdminAcquisitionEvent[];
	gameTitle?: string;
	id: string;
	institutionId?: string;
	institutionName?: string;
	language?: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	courseType?: string;
	price?: { currency: string; minorUnitAmount: number };
	publisherVersion?: string;
	supportedUntil?: string;
	redemptionList: AdminAcquisitionCodeRedemption[];
	revokedAt?: string;
	status: 'active' | 'expired' | 'revoked' | 'used';
	redemptionCount: number;
	eventCount: number;
}

export interface AdminAcquisitionCodeListResponse {
	acquisitionCodeList: AdminAcquisitionCode[];
	totalItemCount: number;
}

export interface CreateAdminAcquisitionCodesInput {
	sectionGameListingId: string;
	expiresAt: string;
	quantity: number;
}

export interface CreateAdminAcquisitionCodesResponse {
	codeList: string[];
}

export async function getInstitutionList(
	query: string,
	offset: number,
	status: string,
	signal?: AbortSignal,
	limit = 10,
	sort?: string,
): Promise<InstitutionListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (status) {
		searchParams.set('status', status);
	}
	if (sort) searchParams.set('sort', sort);

	const response = await adminFetch(`${apiBaseUrl}/admin/institutions?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Institutions could not be loaded.');
	}

	return await response.json() as InstitutionListResponse;
}

export async function getAllInstitutions(signal?: AbortSignal): Promise<Institution[]> {
	return collectOptions(async (offset) => {
		const result = await getInstitutionList('', offset, '', signal, optionPageSize);
		return { items: result.institutionList, total: result.totalItemCount };
	});
}

export async function getInstitution(id: string, signal?: AbortSignal): Promise<Institution> {
	const response = await adminFetch(`${apiBase}/admin/institutions/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Institution not found.' : 'Institution details could not be loaded.');
	}

	const result = await response.json() as { institution: Institution };
	return result.institution;
}

export async function createInstitution(input: CreateInstitutionInput): Promise<Institution> {
	return await saveAdminRecord<CreateInstitutionInput, Institution>(
		'/admin/institutions', 'POST', input, 'institution', 'Institution could not be saved.',
	);
}

export async function updateInstitution(id: string, input: UpdateInstitutionInput): Promise<Institution> {
	return await saveAdminRecord<UpdateInstitutionInput, Institution>(
		`/admin/institutions/${encodeURIComponent(id)}`, 'PATCH', input, 'institution', 'Institution could not be saved.',
	);
}

async function saveAdminRecord<TInput, TRecord>(
	path: string,
	method: 'POST' | 'PATCH',
	input: TInput,
	resourceKey: string,
	fallbackMessage: string,
): Promise<TRecord> {
	const response = await adminFetch(`${apiBase}${path}`, {
		body: JSON.stringify(input),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method,
	});
	if (!response.ok) {
		const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
		throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : fallbackMessage));
	}

	const result = await response.json() as Record<string, TRecord>;
	return result[resourceKey];
}

export async function getSectionList(
	query: string,
	offset: number,
	status: string,
	institutionId: string,
	signal?: AbortSignal,
	limit = 10,
	courseId?: string,
	sort?: string,
): Promise<SectionListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (status) {
		searchParams.set('status', status);
	}
	if (institutionId) {
		searchParams.set('institutionId', institutionId);
	}

	if (courseId) searchParams.set('courseId', courseId);
	if (sort) searchParams.set('sort', sort);

	const response = await adminFetch(`${apiBase}/admin/sections?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Sections could not be loaded.');
	}

	return await response.json() as SectionListResponse;
}

export async function getSectionRoster(id: string, signal?: AbortSignal): Promise<SectionGameListingUser[]> {
	const response = await adminFetch(`${apiBase}/admin/sections/${encodeURIComponent(id)}/roster`, { credentials: 'include', signal });
	if (!response.ok) throw new Error('The section roster could not be loaded.');
	const result = await response.json() as { userList: SectionGameListingUser[] };
	return result.userList;
}

export async function getSection(id: string, signal?: AbortSignal): Promise<Section> {
	const response = await adminFetch(`${apiBase}/admin/sections/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Section not found.' : 'Section details could not be loaded.');
	}

	const result = await response.json() as { section: Section };
	return result.section;
}

export async function createSection(input: CreateSectionInput): Promise<Section> {
	return await saveAdminRecord<CreateSectionInput, Section>(
		'/admin/sections', 'POST', input, 'section', 'Section could not be saved.',
	);
}

export async function updateSection(id: string, input: UpdateSectionInput): Promise<Section> {
	return await saveAdminRecord<UpdateSectionInput, Section>(
		`/admin/sections/${encodeURIComponent(id)}`, 'PATCH', input, 'section', 'Section could not be saved.',
	);
}

export async function getCourseList(
	query: string,
	offset: number,
	status: string,
	institutionId: string,
	signal?: AbortSignal,
	limit = 10,
	sort?: string,
): Promise<CourseListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (status) {
		searchParams.set('status', status);
	}
	if (institutionId) {
		searchParams.set('institutionId', institutionId);
	}
	if (sort) searchParams.set('sort', sort);

	const response = await adminFetch(`${apiBase}/admin/courses?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Courses could not be loaded.');
	}

	return await response.json() as CourseListResponse;
}

export async function getAllCourses(institutionId: string, signal?: AbortSignal): Promise<Course[]> {
	return collectOptions(async (offset) => {
		const result = await getCourseList('', offset, '', institutionId, signal, optionPageSize);
		return { items: result.courseList, total: result.totalItemCount };
	});
}

export async function getCourse(id: string, signal?: AbortSignal): Promise<Course> {
	const response = await adminFetch(`${apiBase}/admin/courses/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Course not found.' : 'Course details could not be loaded.');
	}

	const result = await response.json() as { course: Course };
	return result.course;
}

export async function createCourse(input: CreateCourseInput): Promise<Course> {
	return await saveAdminRecord<CreateCourseInput, Course>(
		'/admin/courses', 'POST', input, 'course', 'Course could not be saved.',
	);
}

export async function updateCourse(id: string, input: UpdateCourseInput): Promise<Course> {
	return await saveAdminRecord<UpdateCourseInput, Course>(
		`/admin/courses/${encodeURIComponent(id)}`, 'PATCH', input, 'course', 'Course could not be saved.',
	);
}

export async function getSectionGameListingList(
	query: string,
	offset: number,
	institutionId: string,
	sectionId: string,
	signal?: AbortSignal,
	limit = 10,
	gameId?: string,
	state?: string,
	filters?: { courseId?: string; gameVersionId?: string; designatedPayor?: string; availability?: string; pricing?: string; sort?: string; openWindow?: string },
): Promise<SectionGameListingListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (institutionId) {
		searchParams.set('institutionId', institutionId);
	}
	if (sectionId) {
		searchParams.set('sectionId', sectionId);
	}

	if (gameId) searchParams.set('gameId', gameId);

	if (state) searchParams.set('state', state);
	for (const [key, value] of Object.entries(filters ?? {})) {
		if (value) searchParams.set(key, value);
	}

	const response = await adminFetch(`${apiBase}/admin/section-game-listings?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Section game listings could not be loaded.');
	}

	return await response.json() as SectionGameListingListResponse;
}

export async function getAllAdminSectionGameListings(signal?: AbortSignal, gameId?: string, institutionId = '', sectionId = ''): Promise<SectionGameListing[]> {
	return collectOptions(async (offset) => {
		const result = await getSectionGameListingList('', offset, institutionId, sectionId, signal, optionPageSize, gameId);
		return { items: result.sectionGameListingList, total: result.totalItemCount };
	});
}

export async function getSectionGameListing(id: string, signal?: AbortSignal, includeRelated = true): Promise<SectionGameListingDetail> {
	const response = await adminFetch(`${apiBase}/admin/section-game-listings/${encodeURIComponent(id)}${includeRelated ? '' : '?includeRelated=0'}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Section game listing not found.' : 'Section game listing details could not be loaded.');
	}

	return await response.json() as SectionGameListingDetail;
}

export async function getSectionListingRecords<Kind extends 'licenses' | 'codes'>(
	id: string, kind: Kind, q: string, offset: number, limit: number, signal: AbortSignal,
): Promise<{ items: (Kind extends 'licenses' ? SectionGameListingLicense : SectionGameListingCode)[]; totalItemCount: number }> {
	const params = new URLSearchParams({ q, offset: String(offset), limit: String(limit) });
	const response = await adminFetch(`${apiBase}/admin/section-game-listings/${encodeURIComponent(id)}/${kind}?${params}`, { credentials: 'include', signal });
	if (!response.ok) throw new Error(`The listing’s ${kind} could not be loaded.`);
	return await response.json();
}

export async function createAdminSectionGameListing(input: CreateAdminSectionGameListingInput): Promise<SectionGameListing> {
	return await saveAdminRecord<CreateAdminSectionGameListingInput, SectionGameListing>(
		'/admin/section-game-listings', 'POST', input, 'sectionGameListing', 'Section game listing could not be saved.',
	);
}

export async function extendAdminSectionGameLicenses(id: string, licenseIds: string[], endAt: string): Promise<void> {
	const response = await adminFetch(`${apiBaseUrl}/admin/section-game-listings/${encodeURIComponent(id)}/licenses`, {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ licenseIds, endAt }),
	});
	if (!response.ok) throw await getAdminSupportRequestError(response, 'Licenses could not be extended.');
}

export async function updateAdminSectionGameListing(id: string, input: UpdateAdminSectionGameListingInput): Promise<SectionGameListing> {
	return await saveAdminRecord<UpdateAdminSectionGameListingInput, SectionGameListing>(
		`/admin/section-game-listings/${encodeURIComponent(id)}`, 'PATCH', input, 'sectionGameListing', 'Section game listing could not be saved.',
	);
}

export async function getInstructorList(
	query: string,
	offset: number,
	institutionId: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<InstructorListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (institutionId) {
		searchParams.set('institutionId', institutionId);
	}

	const response = await adminFetch(`${apiBase}/admin/instructors?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Instructors could not be loaded.');
	}

	return await response.json() as InstructorListResponse;
}

export async function getAllInstructors(signal?: AbortSignal): Promise<Instructor[]> {
	return collectOptions(async (offset) => {
		const result = await getInstructorList('', offset, '', signal, optionPageSize);
		return { items: result.instructorList, total: result.totalItemCount };
	});
}

export async function getAllSections(signal?: AbortSignal, institutionId = ''): Promise<Section[]> {
	return collectOptions(async (offset) => {
		const result = await getSectionList('', offset, '', institutionId, signal, optionPageSize);
		return { items: result.sectionList, total: result.totalItemCount };
	});
}

export async function getInstructor(id: string, signal?: AbortSignal): Promise<InstructorProfile> {
	const response = await adminFetch(`${apiBase}/admin/instructors/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Instructor not found.' : 'Instructor details could not be loaded.');
	}

	const result = await response.json() as { instructor: InstructorProfile };
	return result.instructor;
}

export async function linkInstructorAccount(id: string, email: string): Promise<InstructorProfile> {
	return await saveAdminRecord<{ email: string }, InstructorProfile>(
		`/admin/instructors/${encodeURIComponent(id)}/account`, 'POST', { email }, 'instructor', 'Instructor account could not be linked.',
	);
}

export async function sendInstructorInvitation(id: string, email: string): Promise<InstructorInvitationDeliveryResult> {
	const response = await adminFetch(`${apiBase}/admin/instructors/${encodeURIComponent(id)}/account/invitation`, {
		body: JSON.stringify({ email }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'POST',
	});
	if (!response.ok) {
		const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
		throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : 'Instructor invitation could not be sent.'));
	}

	return await response.json() as InstructorInvitationDeliveryResult;
}

export async function createInstructor(input: CreateInstructorInput): Promise<InstructorProfile> {
	return await saveAdminRecord<CreateInstructorInput, InstructorProfile>(
		'/admin/instructors', 'POST', input, 'instructor', 'Instructor could not be saved.',
	);
}

export async function updateInstructor(id: string, input: UpdateInstructorInput): Promise<InstructorProfile> {
	return await saveAdminRecord<UpdateInstructorInput, InstructorProfile>(
		`/admin/instructors/${encodeURIComponent(id)}`, 'PATCH', input, 'instructor', 'Instructor could not be saved.',
	);
}

export async function getPublisherList(query: string, offset: number, signal?: AbortSignal, limit = 10, sort = ''): Promise<PublisherListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}

	const response = await adminFetch(`${apiBase}/admin/publishers?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Publishers could not be loaded.');
	}

	return await response.json() as PublisherListResponse;
}

export async function getAllPublishers(signal?: AbortSignal): Promise<Publisher[]> {
	return collectOptions(async (offset) => {
		const result = await getPublisherList('', offset, signal, optionPageSize);
		return { items: result.publisherList, total: result.totalItemCount };
	});
}

export async function getPublisher(id: string, signal?: AbortSignal): Promise<PublisherProfile> {
	const response = await adminFetch(`${apiBase}/admin/publishers/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Publisher not found.' : 'Publisher details could not be loaded.');
	}

	const result = await response.json() as { publisher: PublisherProfile };
	return result.publisher;
}

export async function linkPublisherMember(id: string, email: string): Promise<string> {
	const response = await adminFetch(`${apiBase}/admin/publishers/${encodeURIComponent(id)}/members`, {
		body: JSON.stringify({ email }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'POST',
	});
	if (!response.ok) {
		const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
		throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : 'Publisher account could not be linked.'));
	}

	const result = await response.json() as { message: string };
	return result.message;
}

export async function createPublisher(input: CreatePublisherInput): Promise<PublisherProfile> {
	return await saveAdminRecord<CreatePublisherInput, PublisherProfile>(
		'/admin/publishers', 'POST', input, 'publisher', 'Publisher could not be saved.',
	);
}

export async function updatePublisher(id: string, input: UpdatePublisherInput): Promise<PublisherProfile> {
	return await saveAdminRecord<UpdatePublisherInput, PublisherProfile>(
		`/admin/publishers/${encodeURIComponent(id)}`, 'PATCH', input, 'publisher', 'Publisher could not be saved.',
	);
}

export async function getAdminGameList(
	query: string,
	offset: number,
	publication: string,
	publisherId: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<AdminGameListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (publication) {
		searchParams.set('publication', publication);
	}
	if (publisherId) {
		searchParams.set('publisherId', publisherId);
	}

	const response = await adminFetch(`${apiBase}/admin/games?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Games could not be loaded.');
	}

	return await response.json() as AdminGameListResponse;
}

export async function getAdminGame(id: string, signal?: AbortSignal): Promise<AdminGameProfile> {
	const response = await adminFetch(`${apiBase}/admin/games/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 404 ? 'Game not found.' : 'Game details could not be loaded.');
	}

	const result = await response.json() as { game: AdminGameProfile };
	return result.game;
}

export async function getAllAdminGameVersions(signal?: AbortSignal): Promise<AdminGameVersionOption[]> {
	return collectOptions(async (offset) => {
		const searchParams = new URLSearchParams({ limit: String(optionPageSize), offset: String(offset) });
		const response = await adminFetch(`${apiBase}/admin/game-version-options?${searchParams}`, { credentials: 'include', signal });
		if (!response.ok) {
			throw new Error('Game versions could not be loaded.');
		}
		const result = await response.json() as { optionList: AdminGameVersionOption[]; totalItemCount: number };
		return { items: result.optionList, total: result.totalItemCount };
	});
}

export async function createAdminGame(input: CreateAdminGameInput): Promise<AdminGameProfile> {
	return await saveAdminRecord<CreateAdminGameInput, AdminGameProfile>(
		'/admin/games', 'POST', input, 'game', 'Game could not be saved.',
	);
}

export async function updateAdminGame(id: string, input: UpdateAdminGameInput): Promise<AdminGameProfile> {
	return await saveAdminRecord<UpdateAdminGameInput, AdminGameProfile>(
		`/admin/games/${encodeURIComponent(id)}`, 'PATCH', input, 'game', 'Game could not be saved.',
	);
}

export async function createAdminGameVersion(gameId: string, input: CreateAdminGameVersionInput): Promise<AdminGameProfile> {
	return await saveAdminRecord<CreateAdminGameVersionInput, AdminGameProfile>(
		`/admin/games/${encodeURIComponent(gameId)}/versions`, 'POST', input, 'game', 'Game version could not be saved.',
	);
}

export async function updateAdminGameVersion(
	gameId: string,
	versionId: string,
	input: UpdateAdminGameVersionInput,
): Promise<AdminGameProfile> {
	return await saveAdminRecord<UpdateAdminGameVersionInput, AdminGameProfile>(
		`/admin/games/${encodeURIComponent(gameId)}/versions/${encodeURIComponent(versionId)}`,
		'PATCH', input, 'game', 'Game version could not be saved.',
	);
}

export async function createAdminPublicGameListing(gameId: string, input: CreateAdminPublicGameListingInput): Promise<AdminGameProfile> {
	return await saveAdminRecord<CreateAdminPublicGameListingInput, AdminGameProfile>(
		`/admin/games/${encodeURIComponent(gameId)}/public-listings`, 'POST', input, 'game', 'Public listing could not be saved.',
	);
}

export async function updateAdminPublicGameListing(
	gameId: string,
	listingId: string,
	input: UpdateAdminPublicGameListingInput,
): Promise<AdminGameProfile> {
	return await saveAdminRecord<UpdateAdminPublicGameListingInput, AdminGameProfile>(
		`/admin/games/${encodeURIComponent(gameId)}/public-listings/${encodeURIComponent(listingId)}`,
		'PATCH', input, 'game', 'Public listing could not be saved.',
	);
}

export async function getAdminGameListingList(
	type: 'public' | 'section',
	query: string,
	offset: number,
	signal?: AbortSignal,
	state?: string,
	limit = 10,
	filters?: { availability?: string; openWindow?: string },
	sort = '',
): Promise<AdminGameListingListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset), type });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}

	if (state) searchParams.set('state', state);
	if (filters?.availability) searchParams.set('availability', filters.availability);
	if (filters?.openWindow) searchParams.set('openWindow', filters.openWindow);

	const response = await adminFetch(`${apiBase}/admin/game-listings?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Game listings could not be loaded.');
	}

	return await response.json() as AdminGameListingListResponse;
}

export async function getTaxonomyTermList(
	query: string,
	offset: number,
	type: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<TaxonomyTermListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (type) {
		searchParams.set('type', type);
	}

	const response = await adminFetch(`${apiBase}/admin/taxonomy?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Taxonomy terms could not be loaded.');
	}

	return await response.json() as TaxonomyTermListResponse;
}

export async function getAllTaxonomyTerms(signal?: AbortSignal): Promise<TaxonomyTerm[]> {
	return collectOptions(async (offset) => {
		const result = await getTaxonomyTermList('', offset, '', signal, optionPageSize);
		return { items: result.taxonomyTermList, total: result.totalItemCount };
	});
}

export interface AdminTaxonomyUsage {
	games: { id: string; name: string }[];
	gameCount: number;
	sections: { id: string; name: string }[];
	sectionCount: number;
}

export async function getAdminTaxonomyUsage(id: string, signal?: AbortSignal, offset = 0, limit = 15): Promise<AdminTaxonomyUsage> {
	const response = await adminFetch(`${apiBase}/admin/taxonomy/${encodeURIComponent(id)}/usage?offset=${offset}&limit=${limit}`, { credentials: 'include', signal });
	if (!response.ok) throw new Error('Term usage could not be loaded.');
	return await response.json() as AdminTaxonomyUsage;
}

export async function createTaxonomyTerm(input: CreateTaxonomyTermInput): Promise<TaxonomyTerm> {
	return await saveAdminRecord<CreateTaxonomyTermInput, TaxonomyTerm>(
		'/admin/taxonomy', 'POST', input, 'taxonomyTerm', 'Taxonomy term could not be saved.',
	);
}

export async function updateTaxonomyTerm(id: string, input: UpdateTaxonomyTermInput): Promise<TaxonomyTerm> {
	return await saveAdminRecord<UpdateTaxonomyTermInput, TaxonomyTerm>(
		`/admin/taxonomy/${encodeURIComponent(id)}`, 'PATCH', input, 'taxonomyTerm', 'Taxonomy term could not be saved.',
	);
}

export async function getAdminAccountUserList(
	query: string,
	offset: number,
	status: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<AdminAccountUserListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (status) {
		searchParams.set('status', status);
	}

	const response = await adminFetch(`${apiBase}/admin/users?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Users could not be loaded.');
	}

	return await response.json() as AdminAccountUserListResponse;
}

export async function getAdminAccountUser(id: string, signal?: AbortSignal): Promise<AdminAccountUser> {
	const response = await adminFetch(`${apiBase}/admin/users/${encodeURIComponent(id)}`, { credentials: 'include', signal });
	if (!response.ok) throw new Error('The account could not be loaded.');
	return await response.json() as AdminAccountUser;
}

async function getAdminBillingList<T>(
	resource: 'acquisitions' | 'payment-attempts' | 'licenses',
	query: string,
	offset: number,
	filterName: 'mechanism' | 'status',
	filter: string,
	signal?: AbortSignal,
	scope?: { userId: string; gameId?: string },
	limit = 10,
	sort = '',
): Promise<T> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (filter) {
		searchParams.set(filterName, filter);
	}

	if (scope) searchParams.set('userId', scope.userId);
	if (scope?.gameId) searchParams.set('gameId', scope.gameId);

	const response = await adminFetch(`${apiBase}/admin/billing/${resource}?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Billing records could not be loaded.');
	}

	return await response.json() as T;
}

export function getAdminAcquisitionList(
	query: string,
	offset: number,
	mechanism: string,
	signal?: AbortSignal,
	scope?: { userId: string; gameId?: string },
	limit = 10,
	sort = '',
): Promise<{ acquisitionList: AdminBillingAcquisition[]; totalItemCount: number }> {
	return getAdminBillingList<{ acquisitionList: AdminBillingAcquisition[]; totalItemCount: number }>(
		'acquisitions', query, offset, 'mechanism', mechanism, signal, scope, limit, sort,
	);
}

export async function getAdminAcquisitionReport(
	from: string,
	to: string,
	signal?: AbortSignal,
): Promise<AdminAcquisitionReport> {
	const searchParams = new URLSearchParams();
	if (from) {
		searchParams.set('from', from);
	}
	if (to) {
		searchParams.set('to', to);
	}

	const response = await adminFetch(`${apiBase}/admin/billing/acquisition-report?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
		throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : 'Acquisition reports could not be loaded.'));
	}

	return await response.json() as AdminAcquisitionReport;
}

export function getAdminPaymentAttemptList(
	query: string,
	offset: number,
	status: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<{ paymentAttemptList: AdminBillingPaymentAttempt[]; totalItemCount: number }> {
	return getAdminBillingList<{ paymentAttemptList: AdminBillingPaymentAttempt[]; totalItemCount: number }>(
		'payment-attempts', query, offset, 'status', status, signal, undefined, limit, sort,
	);
}

export function getAdminLicenseList(
	query: string,
	offset: number,
	status: string,
	signal?: AbortSignal,
	limit = 10,
	sort = '',
): Promise<{ licenseList: AdminBillingLicense[]; totalItemCount: number }> {
	return getAdminBillingList<{ licenseList: AdminBillingLicense[]; totalItemCount: number }>(
		'licenses', query, offset, 'status', status, signal, undefined, limit, sort,
	);
}

export async function getAdminAcquisitionCodeList(
	query: string,
	offset: number,
	institutionId: string,
	signal?: AbortSignal,
	status?: string,
	limit = 10,
	sort = '',
): Promise<AdminAcquisitionCodeListResponse> {
	const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
	if (sort) searchParams.set('sort', sort);
	if (query.trim()) {
		searchParams.set('q', query.trim());
	}
	if (institutionId) {
		searchParams.set('institutionId', institutionId);
	}

	if (status) searchParams.set('status', status);

	const response = await adminFetch(`${apiBase}/admin/billing/acquisition-codes?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Acquisition codes could not be loaded.');
	}

	return await response.json() as AdminAcquisitionCodeListResponse;
}

export async function getAdminAcquisition(id: string, signal?: AbortSignal): Promise<AdminBillingAcquisitionDetail> {
	const response = await adminFetch(`${apiBase}/admin/billing/acquisitions/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Acquisition details could not be loaded.');
	}

	return await response.json() as AdminBillingAcquisitionDetail;
}

export async function getAdminAcquisitionCode(id: string, signal?: AbortSignal, redemptionOffset = 0, eventOffset = 0): Promise<AdminAcquisitionCode> {
	const response = await adminFetch(`${apiBase}/admin/acquisition-codes/${encodeURIComponent(id)}?redemptionOffset=${redemptionOffset}&eventOffset=${eventOffset}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Acquisition code could not be loaded.');
	}

	return await response.json() as AdminAcquisitionCode;
}

export async function createAdminAcquisitionCodes(
	input: CreateAdminAcquisitionCodesInput,
): Promise<CreateAdminAcquisitionCodesResponse> {
	const response = await adminFetch(`${apiBase}/admin/acquisition-codes`, {
		body: JSON.stringify(input),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'POST',
	});
	if (!response.ok) {
		throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Acquisition codes could not be created.');
	}

	return await response.json() as CreateAdminAcquisitionCodesResponse;
}

export async function revokeAdminAcquisitionCode(id: string, reason: string): Promise<void> {
	const response = await adminFetch(`${apiBase}/admin/acquisition-codes/${encodeURIComponent(id)}/revoke`, {
		body: JSON.stringify({ reason }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'PATCH',
	});
	if (!response.ok) {
		const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
		throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : 'Acquisition code could not be revoked.'));
	}
}

export type AdminSupportCategory =
	| 'general'
	| 'game_technical_support'
	| 'unlisted_institution'
	| 'unlisted_section'
	| 'unlisted_game';

export type AdminSupportStatus = 'open' | 'in_progress' | 'resolved';
export type AdminSupportUrgency = 'normal' | 'low' | 'high';
export type AdminSupportMessageVisibility = 'public' | 'private_note';

export interface AdminSupportTicketMessage {
	authorName: string;
	body: string;
	createdAt: string;
	id: string;
	visibility: AdminSupportMessageVisibility;
}

export interface AdminSupportTicketEvent {
	actorName: string;
	createdAt: string;
	eventType: string;
	newValue: string;
	previousValue?: string;
}

export interface AdminSupportTicket {
	category: AdminSupportCategory;
	courseName?: string;
	eventList?: AdminSupportTicketEvent[];
	gameVersion?: string;
	supportedUntil?: string;
	gameTitle?: string;
	gameId?: string;
	id: string;
	institutionName?: string;
	instructorName?: string;
	lastActivityAt: string;
	messageList?: AdminSupportTicketMessage[];
	requestedSectionName?: string;
	requester: { email: string; id: string; name?: string };
	status: AdminSupportStatus;
	subject: string;
	urgency: AdminSupportUrgency;
}

export interface AdminSupportTicketListResponse {
	itemList: AdminSupportTicket[];
	total: number;
}

async function getAdminSupportRequestError(response: Response, fallback: string): Promise<Error> {
	const body = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
	const message = Array.isArray(body?.message) ? body.message.join(' ') : body?.message;
	return new Error(message || (response.status === 403 ? 'Administrator access is required.' : fallback));
}

export async function getAdminSupportTicketList(
	filter: { category?: string; limit: number; offset: number; q?: string; queue?: string; status?: string; urgency?: string },
	signal?: AbortSignal,
	sort = '',
): Promise<AdminSupportTicketListResponse> {
	const searchParams = new URLSearchParams({ limit: String(filter.limit), offset: String(filter.offset) });
	if (sort) searchParams.set('sort', sort);
	if (filter.category) searchParams.set('category', filter.category);
	if (filter.q?.trim()) searchParams.set('q', filter.q.trim());
	if (filter.status) searchParams.set('status', filter.status);
	if (filter.urgency) searchParams.set('urgency', filter.urgency);
	if (filter.queue) searchParams.set('queue', filter.queue);

	const response = await adminFetch(`${apiBase}/admin/support-tickets?${searchParams}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw await getAdminSupportRequestError(response, 'Support requests could not be loaded.');
	}
	return await response.json() as AdminSupportTicketListResponse;
}

export async function getAdminSupportTicket(id: string, signal?: AbortSignal): Promise<AdminSupportTicket> {
	const response = await adminFetch(`${apiBase}/admin/support-tickets/${encodeURIComponent(id)}`, {
		credentials: 'include',
		signal,
	});
	if (!response.ok) {
		throw await getAdminSupportRequestError(response, 'Support request could not be loaded.');
	}
	return await response.json() as AdminSupportTicket;
}

export async function addAdminSupportTicketMessage(
	ticketId: string,
	body: string,
	visibility: AdminSupportMessageVisibility,
): Promise<AdminSupportTicket> {
	const response = await adminFetch(`${apiBase}/admin/support-tickets/${encodeURIComponent(ticketId)}/messages`, {
		body: JSON.stringify({ body, visibility }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'POST',
	});
	if (!response.ok) {
		throw await getAdminSupportRequestError(response, 'The support reply could not be sent.');
	}
	return await response.json() as AdminSupportTicket;
}

export async function updateAdminSupportTicketStatus(ticketId: string, status: AdminSupportStatus): Promise<AdminSupportTicket> {
	const response = await adminFetch(`${apiBase}/admin/support-tickets/${encodeURIComponent(ticketId)}/status`, {
		body: JSON.stringify({ status }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'PATCH',
	});
	if (!response.ok) {
		throw await getAdminSupportRequestError(response, 'The support status could not be updated.');
	}
	return await response.json() as AdminSupportTicket;
}

export async function updateAdminSupportTicketUrgency(ticketId: string, urgency: AdminSupportUrgency): Promise<AdminSupportTicket> {
	const response = await adminFetch(`${apiBase}/admin/support-tickets/${encodeURIComponent(ticketId)}/urgency`, {
		body: JSON.stringify({ urgency }),
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		method: 'PATCH',
	});
	if (!response.ok) {
		throw await getAdminSupportRequestError(response, 'The support urgency could not be updated.');
	}
	return await response.json() as AdminSupportTicket;
}
export async function adminDocumentRequest<T>(
	path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', body?: object, signal?: AbortSignal,
): Promise<T> {
	const response = await adminFetch(`${apiBase}/admin/${path}`, {
		credentials: 'include', method, signal,
		headers: body ? { 'Content-Type': 'application/json' } : undefined,
		body: body ? JSON.stringify(body) : undefined,
	});
	if (!response.ok) {
		const error = await response.json().catch(() => undefined) as { message?: string | string[] } | undefined;
		throw new Error(Array.isArray(error?.message) ? error.message.join(' ') : error?.message ?? 'The document request failed.');
	}
	return response.json() as Promise<T>;
}
