import { notFound } from "next/navigation";

import { InstructorSectionView } from "../../../../../../../feature/instructor/client/component/instructor-section-view";
import { isLocale } from "../../../../../../../i18n/routing";

export default async function InstructorSectionGamePage({
	params,
}: {
	params: Promise<{ sectionId: string; gameListingId: string; locale: string }>;
}) {
	const { sectionId, gameListingId, locale } = await params;
	if (!isLocale(locale)) notFound();

	return <InstructorSectionView sectionId={sectionId} gameListingId={gameListingId}/>;
}