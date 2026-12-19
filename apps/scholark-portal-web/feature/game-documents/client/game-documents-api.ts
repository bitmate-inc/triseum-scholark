import { api } from "../../api/client/api/api-base";

export type Agreement = { id: string; title: string; version: string; documentUrl: string };
export type Resource = { id: string; title: string; group: string; description?: string; url: string };

export const gameDocumentsApi = api.injectEndpoints({
	endpoints: (build) => ({
		getPublicGameResources: build.query<Resource[], { slug: string; versionId?: string }>({
			query: ({ slug, versionId }) => ({
				url: `/api/v1/catalog/game/${encodeURIComponent(slug)}/resources`,
				params: versionId ? { versionId } : undefined,
			}),
		}),
		getLicensedGameDocuments: build.query<{ resources: Resource[]; agreement?: Agreement }, string>({
			query: (licenseId) => `/api/v1/user/me/library/${licenseId}/documents`,
			keepUnusedDataFor: 0,
		}),
		getInstructorGameResources: build.query<Resource[], string>({
			query: (listingId) => `/api/v1/instructor/listings/${listingId}/resources`,
			keepUnusedDataFor: 0,
		}),
		acceptGameAgreement: build.mutation<void, { licenseId: string; revisionId: string }>({
			query: ({ licenseId, revisionId }) => ({
				url: `/api/v1/user/me/library/${licenseId}/agreement`,
				method: "POST",
				body: { revisionId },
			}),
		}),
	}),
});

export const {
	useGetPublicGameResourcesQuery, useGetLicensedGameDocumentsQuery,
	useGetInstructorGameResourcesQuery, useAcceptGameAgreementMutation,
} = gameDocumentsApi;
