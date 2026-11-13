import { api } from "../../../api/client/api/api-base";

export type SupportTicketCategory =
	| "general"
	| "game_technical_support"
	| "unlisted_institution"
	| "unlisted_classroom"
	| "unlisted_game";

export type SupportTicketStatus = "open" | "in_progress" | "resolved";
export type SupportTicketUrgency = "normal" | "low" | "high";
export type SupportMessageVisibility = "public" | "private_note";

export type SupportTicketMessage = {
	authorName: string;
	body: string;
	createdAt: string;
	id: string;
	visibility: SupportMessageVisibility;
};

export type SupportTicketListItem = {
	category: SupportTicketCategory;
	courseName?: string;
	gameTitle?: string;
	id: string;
	institutionName?: string;
	lastActivityAt: string;
	requester?: { email: string; id: string; name?: string };
	status: SupportTicketStatus;
	subject: string;
	urgency?: SupportTicketUrgency;
};

export type SupportTicketDetail = SupportTicketListItem & {
	eventList?: { actorName: string; createdAt: string; eventType: string; newValue: string; previousValue?: string }[];
	instructorName?: string;
	messageList: SupportTicketMessage[];
	requestedClassroomName?: string;
};

export type CreateSupportTicketInput = {
	category: SupportTicketCategory;
	subject?: string;
	message: string;
	institutionId?: string;
	courseId?: string;
	gameVersionId?: string;
	requestedInstitutionName?: string;
	requestedCourseName?: string;
	instructorName?: string;
	requestedClassroomName?: string;
	requestedGameTitle?: string;
};

type SupportTicketListResponse = { itemList: SupportTicketListItem[]; total: number };

const supportApi = api.injectEndpoints({
	endpoints: (build) => ({
		getUserSupportTicketList: build.query<SupportTicketListResponse, { limit: number; offset: number }>({
			providesTags: ["SupportTickets"],
			query: ({ limit, offset }) => ({
				params: { limit, offset },
				url: "/api/v1/user/me/support-tickets",
			}),
		}),
		getUserSupportTicket: build.query<SupportTicketDetail, string>({
			providesTags: (_result, _error, ticketId) => [{ id: ticketId, type: "SupportTickets" }],
			query: (ticketId) => `/api/v1/user/me/support-tickets/${ticketId}`,
		}),
		createUserSupportTicket: build.mutation<SupportTicketDetail, CreateSupportTicketInput>({
			invalidatesTags: ["SupportTickets"],
			query: (body) => ({ body, method: "POST", url: "/api/v1/user/me/support-tickets" }),
		}),
		addUserSupportTicketMessage: build.mutation<SupportTicketDetail, { body: string; ticketId: string }>({
			invalidatesTags: (_result, _error, { ticketId }) => ["SupportTickets", { id: ticketId, type: "SupportTickets" }],
			query: ({ body, ticketId }) => ({
				body: { body },
				method: "POST",
				url: `/api/v1/user/me/support-tickets/${ticketId}/messages`,
			}),
		}),
	}),
});

export const {
	useAddUserSupportTicketMessageMutation,
	useCreateUserSupportTicketMutation,
	useGetUserSupportTicketListQuery,
	useGetUserSupportTicketQuery,
} = supportApi;