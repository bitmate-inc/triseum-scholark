import { api } from "../../../api/client/api/api-base";

export type PaymentAttemptStatus = "pending" | "fulfilled" | "failed" | "reconciliation_required";

export interface PaymentAttempt {
	canRevalidate: boolean;
	createdAt: string;
	fulfilledAt?: string;
	gameTitle: string;
	id: string;
	price: { currency: string; minorUnitAmount: number };
	publicListing?: boolean;
	status: PaymentAttemptStatus;
}

interface PaymentAttemptListResponse {
	itemList: PaymentAttempt[];
	selectedAttempt?: PaymentAttempt;
	totalItemCount: number;
}

const billingApi = api.injectEndpoints({
	endpoints: (build) => ({
		getPaymentAttempts: build.query<PaymentAttemptListResponse, { limit: number; offset: number; attemptId?: string }>({
			providesTags: ["PaymentAttempts"],
			query: (params) => ({ url: "/api/v1/user/me/payment-attempts", params }),
		}),
		revalidatePaymentAttempt: build.mutation<{ checkoutUrl?: string; status: PaymentAttemptStatus }, string>({
			invalidatesTags: ["PaymentAttempts"],
			query: (attemptId) => ({
				method: "POST",
				url: `/api/v1/user/me/payment-attempts/${encodeURIComponent(attemptId)}/revalidate`,
			}),
		}),
	}),
});

export const { useGetPaymentAttemptsQuery, useRevalidatePaymentAttemptMutation } = billingApi;
