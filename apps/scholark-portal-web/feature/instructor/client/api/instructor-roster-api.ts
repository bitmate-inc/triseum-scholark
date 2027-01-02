import { api } from "../../../api/client/api/api-base";
import type {
	CreateInstructorSectionGameGradingRuleRequestDto,
	InstructorGradeResultResponseDto,
	InstructorSectionGameGradingRuleResponseDto,
	InstructorSectionGameListingResponseDto,
	InstructorSectionResponseDto,
	InstructorStudentResponseDto,
} from "../../../api/client/api/generated-api";

type PointRange<T = string> = { minimum: number; maximum: number; value: T };

export type InstructorGradingConfig = Omit<CreateInstructorSectionGameGradingRuleRequestDto, "method"> & {
	method: CreateInstructorSectionGameGradingRuleRequestDto["method"] | "completion_points";
	levelPoints?: Record<string, number>;
	letterGradeRanges?: PointRange[];
	passFailRanges?: PointRange<"pass" | "fail">[];
};

type InstructorGrade = Omit<InstructorGradeResultResponseDto, "content"> & {
	isFinal: boolean;
	content: InstructorGradeResultResponseDto["content"] & { letterGrade?: string; passFail?: "pass" | "fail" };
};

export type InstructorRosterStudent = Omit<InstructorStudentResponseDto, "gradeResult"> & { gradeResult?: InstructorGrade };
type InstructorGradingRule = Omit<InstructorSectionGameGradingRuleResponseDto, "config"> & { config: InstructorGradingConfig };
export type InstructorRosterListing = Omit<InstructorSectionGameListingResponseDto, "studentList" | "gradingRule"> & {
	studentList: InstructorRosterStudent[];
	isPreviousRevision?: boolean;
	gradingRule?: InstructorGradingRule;
};
type InstructorRoster = Omit<InstructorSectionResponseDto, "sectionGameListingList"> & { sectionGameListingList: InstructorRosterListing[] };

export const rosterApi = api.injectEndpoints({
	endpoints: (build) => ({
		emailSectionAcquisitionLink: build.mutation<void, { sectionId: string; listingId: string; email: string; locale: "en" | "es" }>({
			query: ({ sectionId, listingId, ...body }) => ({
				url: `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/acquisition-email`,
				method: "POST",
				body,
			}),
		}),
		getInstructorProgressStatistics: build.query<{
			studentCount: number;
			reportingCount: number;
			levels: { sectionIndex: string; label: string; completedCount: number }[];
		}, { sectionId: string; listingId: string }>({
			query: ({ sectionId, listingId }) => `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/progress-statistics`,
		}),
		getInstructorAcquisitionLinks: build.query<{
			designatedPayor: "student" | "institution";
			canEmail: boolean;
			codeList: { id: string; code?: string; codeSuffix: string; expiresAt: string; usedCount: number }[];
		}, { sectionId: string; listingId: string }>({
			query: ({ sectionId, listingId }) => `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/acquisition-links`,
		}),
		saveInstructorGradingRule: build.mutation<InstructorGradingRule, { sectionId: string; listingId: string; config: Omit<InstructorGradingConfig, "method" | "completionThresholdPercent"> & { method: "completion_points"; levelPoints: Record<string, number> } }>({
			query: ({ sectionId, listingId, config }) => ({
				url: `/api/v1/instructor/me/sections/${sectionId}/game-listings/${listingId}/grading-rules`,
				method: "POST",
				body: config,
			}),
		}),
		getInstructorRoster: build.query<InstructorRoster, {
			sectionId: string;
			listingId: string;
			studentId?: string;
			offset?: number;
			search?: string;
			progress?: string;
			sortBy?: "student" | "progress" | "lastReport";
			sortDirection?: "asc" | "desc";
		}>({
			query: ({ sectionId, ...params }) => ({ url: `/api/v1/instructor/me/sections/${sectionId}`, params }),
		}),
	}),
});

export const { useEmailSectionAcquisitionLinkMutation, useGetInstructorProgressStatisticsQuery, useGetInstructorAcquisitionLinksQuery, useGetInstructorRosterQuery, useLazyGetInstructorRosterQuery, useSaveInstructorGradingRuleMutation } = rosterApi;
