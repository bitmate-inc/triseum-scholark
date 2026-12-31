import type { Media } from "../../../media/shared/model/media";
import type { Game, TaxonomyTerm } from "./game";

export type EducationCatalogStatus = "active" | "inactive";

export type Instructor = {
	id: string;
	name: string;
	slug: string;
};

export type Institution = {
	id: string;
	name: string;
	slug: string;
	cover?: Media;
	summary?: string;
	description?: string;
	websiteUrl?: string;
	status: EducationCatalogStatus;
};

export type Course = {
	id: string;
	institution: Institution;
	name: string;
	code: string;
	slug: string;
	cover?: Media;
	summary?: string;
	description?: string;
	status: EducationCatalogStatus;
	courseType: 'standard' | 'game-based';
};

export type Section = {
	id: string;
	institution: Institution;
	name: string;
	code: string;
	slug: string;
	language: string;
	cover?: Media;
	summary?: string;
	description?: string;
	status: EducationCatalogStatus;
	courseList: Pick<Course, "id" | "name" | "code" | "slug" | "courseType">[];
	instructorList: Instructor[];
	taxonomyTermList: TaxonomyTerm[];
};

export type AssignmentRequirements = {
	method: string;
	scoreMaximum: number;
	completionThresholdPercent?: number;
	levelList: { sectionIndex: string; label: string; points?: number }[];
	passFailRanges?: { minimum: number; maximum: number; value: string }[];
	letterGradeRanges?: { minimum: number; maximum: number; value: string }[];
};

export type SectionFinderItem = Pick<Section, "id" | "name" | "code" | "slug" | "summary" | "description"> & {
	institution: Pick<Institution, "id" | "name" | "slug">;
	courseList: Section["courseList"];
	instructorList: Instructor[];
	availableGameCount: number;
};

export type SectionGameListing = {
	id: string;
	section: Pick<Section, "id" | "name" | "slug" | "institution"> & { courseNameList: string[]; instructorNameList: string[] };
	requirements?: AssignmentRequirements;
	game: Game;
	designatedPayor: "student" | "institution";
	gameVersionId: string;
	supportedUntil?: string;
	language: string;
	courseType: string;
	customizationId?: string;
	price?: {
		minorUnitAmount: number;
		currency: string;
	};
	includedLicenseQuantity?: number;
	startAt: string;
	endAt: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	createdAt: string;
	updatedAt: string;
};

export type InstitutionListResponse = {
	institutionList: Institution[];
	totalItemCount: number;
};

export type CourseListResponse = {
	courseList: Course[];
	totalItemCount: number;
};

export type SectionListResponse = {
	sectionList: Section[];
	totalItemCount: number;
};

export type SectionFinderListResponse = {
	sectionList: SectionFinderItem[];
	totalItemCount: number;
};

export type SectionGameListingListResponse = {
	sectionGameListingList: SectionGameListing[];
	totalItemCount: number;
};

export type SectionGameListingResponse = {
	sectionGameListing: SectionGameListing;
};

export type EducationListQuery = {
	availability?: "available" | "closed";
	q?: string;
	limit?: number;
	offset?: number;
	institutionId?: string;
	courseId?: string;
	sectionId?: string;
};

export type AcademicItem = Institution | Course | Section;
export type AcademicSearchItem = Institution | Course | SectionFinderItem;
export type AcademicResource = "institution" | "course" | "section";