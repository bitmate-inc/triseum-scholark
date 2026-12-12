import { notFound } from "next/navigation";

import { SectionGameListingAcquisitionSuccess } from "../../../../../../../feature/acquisition/client/component/section-game-listing-acquisition-success";
import { getSectionGameListingRequest } from "../../../../../../../feature/catalog/server/request/education.request";
import { ProtectedLibrary } from "../../../../../../../feature/library/client/component/protected-library";

export default async function SectionGameListingAcquisitionSuccessPage({ params }: { params: Promise<{ id: string }> }) {
	const sectionGameListing = await getSectionGameListingRequest((await params).id);
	if (!sectionGameListing) notFound();
	return <ProtectedLibrary><SectionGameListingAcquisitionSuccess sectionGameListing={sectionGameListing}/></ProtectedLibrary>;
}