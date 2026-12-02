import { notFound } from "next/navigation";

import { SectionGameListingAcquisitionConfirmation } from "../../../../../feature/acquisition/client/component/section-game-listing-acquisition-confirmation";
import { getSectionGameListingRequest } from "../../../../../feature/catalog/server/request/education.request";

export default async function AcquireSectionGameListingPage({ params }: { params: Promise<{ id: string }> }) {
	const sectionGameListing = await getSectionGameListingRequest((await params).id);
	if (!sectionGameListing) notFound();
	return <SectionGameListingAcquisitionConfirmation sectionGameListing={sectionGameListing}/>;
}