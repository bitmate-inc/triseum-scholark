import { api } from "../../../api/client/api/api-base";
import type { InstructorSectionResponseDto } from "../../../api/client/api/generated-api";

type InstructorRosterResponse = Omit<InstructorSectionResponseDto, "sectionGameListingList"> & {
	sectionGameListingList: (InstructorSectionResponseDto["sectionGameListingList"][number] & { totalStudentCount: number; supportedUntil?: string; canCreateInvite?: boolean })[];
};

const rosterApi = api.injectEndpoints({
	endpoints: (build) => ({
		getInstructorRoster: build.query<InstructorRosterResponse, {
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

export const { useGetInstructorRosterQuery, useLazyGetInstructorRosterQuery } = rosterApi;
