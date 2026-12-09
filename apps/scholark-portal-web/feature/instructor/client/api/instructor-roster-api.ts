import { api } from "../../../api/client/api/api-base";
import type { InstructorSectionResponseDto } from "../../../api/client/api/generated-api";

const rosterApi = api.injectEndpoints({
	endpoints: (build) => ({
		getInstructorPowerScoreLeaderboard: build.query<
			{ rank: number; firstName: string | null; lastName: string | null; powerScore: number }[],
			{ sectionId: string; listingId: string; sectionIndex: string }
		>({
			query: ({ sectionId, listingId, sectionIndex }) => ({
				url: `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/power-score-leaderboard`,
				params: { sectionIndex },
			}),
		}),

		getInstructorRoster: build.query<InstructorSectionResponseDto, {
			sectionId: string;
			listingId: string;
			studentId?: string;
			offset?: number;
			search?: string;
			progress?: string;
		}>({
			query: ({ sectionId, ...params }) => ({ url: `/api/v1/instructor/me/sections/${sectionId}`, params }),
		}),
	}),
});

export const { useGetInstructorPowerScoreLeaderboardQuery, useGetInstructorRosterQuery, useLazyGetInstructorRosterQuery } = rosterApi;
