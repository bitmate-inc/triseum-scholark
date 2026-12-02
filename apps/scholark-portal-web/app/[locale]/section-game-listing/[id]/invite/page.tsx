import { notFound } from "next/navigation";

import { SectionInviteRedemption } from "../../../../../feature/acquisition/client/component/section-invite-redemption";
import { getSectionGameListingRequest } from "../../../../../feature/catalog/server/request/education.request";

export default async function SectionGameInvitePage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
	const listing = await getSectionGameListingRequest(id);
	if (listing?.designatedPayor !== "institution") notFound();

	return <SectionInviteRedemption listing={listing}/>;
}
