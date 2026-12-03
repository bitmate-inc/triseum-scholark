import { notFound } from "next/navigation";

import { InstructorSectionView } from "../../../../../../../feature/instructor/client/component/instructor-section-view";
import { isLocale } from "../../../../../../../i18n/routing";

export default async function InstructorSectionGamePage({
	params,
	searchParams,
}: {
	params: Promise<{ sectionId: string; gameListingId: string; locale: string }>;
	searchParams: Promise<{ view?: string | string[] }>;
}) {
	const { sectionId, gameListingId, locale } = await params;
	if (!isLocale(locale)) notFound();

	return <InstructorSectionView groupedView={(await searchParams).view === "course"} sectionId={sectionId} gameListingId={gameListingId}/>;
}
