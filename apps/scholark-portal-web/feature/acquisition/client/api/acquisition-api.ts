import { api } from "../../../api/client/api/api-base";
import type { PaymentAttemptStatus } from "../../../billing/client/api/billing-api";
import type { SectionGameListingResponse } from "../../../catalog/shared/model/education";

const acquisitionApi = api.injectEndpoints({
	endpoints: (build) => ({
		acquireSectionGameListing: build.mutation<{ checkoutUrl: string; checkoutSessionId: string }, string>({
			query: (sectionGameListingId) => ({
				method: "POST",
				url: `/api/v1/catalog/section-game-listing/${sectionGameListingId}/acquisition`,
			}),
		}),
		getPreviousInvite: build.query<SectionGameListingResponse, { sectionGameListingId: string; code: string }>({
			keepUnusedDataFor: 0,
			query: ({ sectionGameListingId, code }) => ({
				body: { code },
				method: "POST",
				url: `/api/v1/catalog/section-game-listing/${sectionGameListingId}/previous-invite`,
			}),
		}),
		getCheckoutStatus: build.query<{ status: PaymentAttemptStatus }, string>({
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

export const { useAcquireSectionGameListingMutation, useGetCheckoutStatusQuery, useGetPreviousInviteQuery, useRedeemAcquisitionCodeMutation } = acquisitionApi;
