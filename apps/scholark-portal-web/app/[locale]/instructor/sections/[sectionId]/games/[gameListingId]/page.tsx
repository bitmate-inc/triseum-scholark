import { notFound } from "next/navigation";

import { InstructorSectionView } from "../../../../../../../feature/instructor/client/component/instructor-section-view";
import { isLocale } from "../../../../../../../i18n/routing";

export default async function InstructorSectionGamePage({
	params,
	searchParams,
}: {
	params: Promise<{ sectionId: string; gameListingId: string; locale: string }>;
	searchParams: Promise<{ q?: string; term?: string }>;
}) {
	const { sectionId, gameListingId, locale } = await params;
	if (!isLocale(locale)) notFound();

	const { q, term } = await searchParams;
	const suffix = `?${new URLSearchParams({ q: typeof q === "string" ? q : "", term: typeof term === "string" ? term : "all" })}`;
	return <InstructorSectionView key={gameListingId} suffix={suffix} sectionId={sectionId} gameListingId={gameListingId}/>;
}
