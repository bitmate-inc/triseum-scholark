import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import type { SupportTicketCategory } from "../../../feature/support/client/api/support-api";
import { SupportDashboard } from "../../../feature/support/client/component/support-dashboard";
import { isLocale } from "../../../i18n/routing";

type SupportPageProps = {
	params: Promise<{ locale: string }>;
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function getString(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

function getCategory(value: string | undefined): SupportTicketCategory | undefined {
	const categoryList: SupportTicketCategory[] = [
		"general",
		"game_technical_support",
		"unlisted_institution",
		"unlisted_section",
		"unlisted_game",
	];
	return categoryList.find((category) => category === value);
}

export async function generateMetadata({ params }: SupportPageProps): Promise<Metadata> {
	const { locale } = await params;
	if (!isLocale(locale)) notFound();
	const t = await getTranslations({ locale, namespace: "metadata" });
	return { title: t("supportTitle"), description: t("supportDescription") };
}

export default async function SupportPage({ searchParams }: SupportPageProps) {
	const query = await searchParams;
	return (
		<SupportDashboard initialContext={{
			category: getCategory(getString(query.category)),
			courseId: getString(query.courseId),
			courseName: getString(query.courseName),
			gameTitle: getString(query.gameTitle),
			paymentDate: getString(query.paymentDate),
			sectionName: getString(query.sectionName),
			lastReport: getString(query.lastReport),
			gameVersion: getString(query.gameVersion),
			gameVersionId: getString(query.gameVersionId),
			institutionId: getString(query.institutionId),
			institutionName: getString(query.institutionName),
		}}/>
	);
}