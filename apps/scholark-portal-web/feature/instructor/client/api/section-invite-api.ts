import { api } from "../../../api/client/api/api-base";

const sectionInviteApi = api.injectEndpoints({
	endpoints: (build) => ({
		createSectionInvite: build.mutation<{ code: string; expiresAt: string }, { sectionId: string; listingId: string }>({
			query: ({ sectionId, listingId }) => ({
				method: "POST",
				url: `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/invite`,
			}),
		}),
	}),
});

export const { useCreateSectionInviteMutation } = sectionInviteApi;
