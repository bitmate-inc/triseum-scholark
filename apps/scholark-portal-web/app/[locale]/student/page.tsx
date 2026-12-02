import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { StudentPortalView } from "../../../feature/student/client/component/student-portal-view";
import { isLocale } from "../../../i18n/routing";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	if (!isLocale(locale)) notFound();
	const t = await getTranslations({ locale, namespace: "metadata" });
	return { title: t("sectionLibraryTitle"), description: t("sectionLibraryDescription") };
}

export default function StudentPortalPage() {
	return <StudentPortalView/>;
}