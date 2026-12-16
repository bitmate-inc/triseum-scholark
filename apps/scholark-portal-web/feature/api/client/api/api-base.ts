import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const api = createApi({
	baseQuery: fetchBaseQuery({
		baseUrl: "",
		credentials: "include",
	}),
	tagTypes: ["Library", "PaymentAttempts", "SupportTickets"],
	endpoints: () => ({}),
	reducerPath: "api",
});
