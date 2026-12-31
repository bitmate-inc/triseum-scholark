import { InstructorDashboard } from "../../../../../feature/instructor/client/component/instructor-dashboard";

export default async function InstructorSectionPage({ params, searchParams }: {
	params: Promise<{ sectionId: string }>;
	searchParams: Promise<{ q?: string; term?: string }>;
}) {
	const { sectionId } = await params;
	const { q, term } = await searchParams;
	return <InstructorDashboard sectionId={sectionId} initialSearch={typeof q === "string" ? q : ""} initialTerm={typeof term === "string" ? term : "all"}/>;
}
