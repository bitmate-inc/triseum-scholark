import { BillingPageContent } from "../../../feature/billing/client/component/billing-page-content";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ attemptId?: string | string[] }> }) {
	const { attemptId } = await searchParams;
	return <BillingPageContent attemptId={typeof attemptId === "string" ? attemptId : undefined}/>;
}
