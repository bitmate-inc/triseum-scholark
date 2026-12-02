import { api } from "../../../api/client/api/api-base";

const acquisitionApi = api.injectEndpoints({
	endpoints: (build) => ({
		acquireGame: build.mutation<{ checkoutUrl: string; checkoutSessionId: string }, { language: string; publicListingId: string }>({
			query: ({ language, publicListingId }) => ({
				body: { language, publicListingId },
				method: "POST",
				url: "/api/v1/catalog/game/acquisition",
			}),
		}),
		acquireSectionGameListing: build.mutation<{ checkoutUrl: string; checkoutSessionId: string }, string>({
			query: (sectionGameListingId) => ({
				method: "POST",
				url: `/api/v1/catalog/section-game-listing/${sectionGameListingId}/acquisition`,
			}),
		}),
		getCheckoutStatus: build.query<{ status: "pending" | "fulfilled" | "failed" }, string>({
			query: (checkoutSessionId) => ({
				url: `/api/v1/user/me/checkout-status?checkoutSessionId=${encodeURIComponent(checkoutSessionId)}`,
			}),
		}),
		redeemAcquisitionCode: build.mutation<{ licenseId: string; licenseDurationDays?: number; licenseEndAt?: string }, { sectionGameListingId: string; code: string }>({
			query: ({ sectionGameListingId, code }) => ({
				body: { code },
				method: "POST",
				url: `/api/v1/catalog/section-game-listing/${sectionGameListingId}/redeem-code`,
			}),
		}),
	}),
});

export const { useAcquireSectionGameListingMutation, useAcquireGameMutation, useGetCheckoutStatusQuery, useRedeemAcquisitionCodeMutation } = acquisitionApi;
