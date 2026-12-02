import "server-only";

import { apiFetch, ApiRequestError } from "../../../api/server/request/api-fetch";
import type {
	Course,
	CourseListResponse,
	EducationListQuery,
	Institution,
	InstitutionListResponse,
	Section,
	SectionFinderListResponse,
	SectionGameListingListResponse,
	SectionGameListingResponse,
	SectionListResponse,
} from "../../shared/model/education";

function createQueryString(query: EducationListQuery): string {
	const searchParams = new URLSearchParams();

	for (const [key, value] of Object.entries(query)) {
		if (value !== undefined) searchParams.set(key, String(value));
	}

	const queryString = searchParams.toString();
	return queryString ? `?${queryString}` : "";
}

async function getBySlug<T>(resource: string, slug: string, responseKey: string): Promise<T | undefined> {
	try {
		const response = await apiFetch<Record<string, T>>(
			`/api/v1/catalog/${resource}/by-slug/${encodeURIComponent(slug)}`,
		);
		return response[responseKey];
	} catch (error) {
		if (error instanceof ApiRequestError && error.status === 404) return undefined;
		throw error;
	}
}

export function getInstitutionListRequest(query: EducationListQuery = {}) {
	return apiFetch<InstitutionListResponse>(`/api/v1/catalog/institution${createQueryString(query)}`);
}

export function getInstitutionRequest(slug: string) {
	return getBySlug<Institution>("institution", slug, "institution");
}

export function getCourseListRequest(query: EducationListQuery = {}) {
	return apiFetch<CourseListResponse>(`/api/v1/catalog/course${createQueryString(query)}`);
}

export function getCourseRequest(slug: string) {
	return getBySlug<Course>("course", slug, "course");
}

export function getSectionListRequest(query: EducationListQuery = {}) {
	return apiFetch<SectionListResponse>(`/api/v1/catalog/section${createQueryString(query)}`);
}

export function getSectionFinderListRequest(query: EducationListQuery = {}) {
	return apiFetch<SectionFinderListResponse>(`/api/v1/catalog/section/finder${createQueryString(query)}`);
}

export async function getSectionRequest(slug: string) {
	const section = await getBySlug<Section>("section", slug, "section");
	if (!section) return undefined;

	return {
		...section,
		courseList: section.courseList ?? [],
		instructorList: section.instructorList ?? [],
		taxonomyTermList: section.taxonomyTermList ?? [],
	};
}

export function getSectionGameListingListRequest(query: EducationListQuery = {}) {
	return apiFetch<SectionGameListingListResponse>(`/api/v1/catalog/section-game-listing${createQueryString(query)}`);
}

export async function getSectionGameListingRequest(id: string) {
	try {
		const response = await apiFetch<SectionGameListingResponse>(`/api/v1/catalog/section-game-listing/${encodeURIComponent(id)}`);
		return response.sectionGameListing;
	} catch (error) {
		if (error instanceof ApiRequestError && error.status === 404) return undefined;
		throw error;
	}
}