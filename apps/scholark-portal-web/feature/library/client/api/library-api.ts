import { api } from "../../../api/client/api/api-base";
import type { UserLibraryItemResponseDto } from "../../../api/client/api/generated-api";
import type { AssignmentRequirements } from "../../../catalog/shared/model/education";

export type UserLibraryItem = {
	gradeCalculationState: UserLibraryItemResponseDto["gradeCalculationState"];
	gradingEndAt?: string;
	requirements?: AssignmentRequirements;
	id: string;
	game: {
		id: string;
		slug: string;
		title: string;
	};
	gameVersion: {
		id: string;
		publisherVersion: string;
		supportedUntil?: string;
		runUrl?: string | null;
		progressStructure?: {
			schemaVersion: number;
			sectionList: Array<{
				sectionIndex: string;
				label: string;
				metricList: Array<{ key: string; label: string; pointsPossible?: number }>;
			}>;
		};
	};
	language: string;
	courseType: string;
	customizationId?: string;
	section?: {
		institution?: { id: string; name: string; slug: string };
		id: string;
		name: string;
		slug: string;
	};
	sectionGameListingId?: string;
	progress?: {
		schemaVersion: number;
		updatedAt: string;
		summary?: {
			playTimeSeconds?: number | null;
			sessionCount?: number | null;
			completionPercent?: number | null;
			completed?: boolean | null;
			metrics?: Record<string, number | null> | null;
		} | null;
		sectionList?: Array<{
			sectionIndex: string;
			completionPercent?: number | null;
			completed?: boolean | null;
			metrics?: Record<string, number | null> | null;
		}>;
	};
	gradeResult?: {
		isFinal: boolean;
		createdAt: string;
		content: {
			scoreGiven: number | null;
			letterGrade?: string;
			passFail?: "pass" | "fail";
			scoreMaximum: number;
			percentage: number | null;
			activityProgress: "unknown" | "in_progress" | "completed";
			gradingProgress: "not_ready" | "pending" | "fully_graded" | "incompatible";
			sectionResultList: Array<{
				sectionIndex: string;
				label: string;
				points: number;
				pointsPossible: number;
				percentage: number;
			}>;
		};
	};
	startAt: string;
	endAt: string;
	createdAt: string;
	isActive: boolean;
	status: "active" | "scheduled" | "expired";
	acquisitionMechanism: string;
};

export type UserLibraryResponse = {
	itemList: UserLibraryItem[];
	institutionList?: { id: string; name: string; slug: string }[];
	recentInstitutionId?: string;
	totalItemCount?: number;
};

type LaunchResult = { licenseId: string; launchUrl: string; gameVersionId: string } & (
	| { launchMode: "direct" }
	| { launchMode: "proxy"; launchTicket: string; validForSeconds: number }
);

const libraryApi = api.injectEndpoints({
	endpoints: (build) => ({
		getUserLibrary: build.query<UserLibraryResponse, void | { limit: number; offset?: number; institutionId?: string }>({
			providesTags: ["Library"],
			query: (page) => ({ url: "/api/v1/user/me/library", params: { scope: "section", view: "summary", ...page } }),
		}),
		getUserLibraryItem: build.query<UserLibraryResponse, string>({
			providesTags: ["Library"],
			query: (licenseId) => `/api/v1/user/me/library/${licenseId}`,
		}),
		launchGame: build.mutation<LaunchResult, string>({
			query: (licenseId) => ({
				url: `/api/v1/user/me/library/${licenseId}/launch`,
				method: "POST",
			}),
		}),
	}),
});

export const { useGetUserLibraryQuery, useGetUserLibraryItemQuery, useLazyGetUserLibraryItemQuery, useLaunchGameMutation } = libraryApi;
