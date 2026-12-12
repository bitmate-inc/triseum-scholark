import { notFound } from "next/navigation";

import { SectionGameListingAcquisitionConfirmation } from "../../../../../../feature/acquisition/client/component/section-game-listing-acquisition-confirmation";
import { getSectionGameListingRequest } from "../../../../../../feature/catalog/server/request/education.request";

export const metadata = { referrer: "no-referrer" } as const;

export default async function AcquireSectionGameListingPage({ params, searchParams }: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ code?: string | string[] }>;
}) {
	const sectionGameListing = await getSectionGameListingRequest((await params).id);
	if (!sectionGameListing) notFound();

	const { code } = await searchParams;
	const initialCode = sectionGameListing.designatedPayor === "institution" && typeof code === "string"
		? code.slice(0, 100)
		: undefined;
	return <SectionGameListingAcquisitionConfirmation initialCode={initialCode} sectionGameListing={sectionGameListing}/>;
}
