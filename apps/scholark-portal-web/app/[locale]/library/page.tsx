import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { isLocale } from "../../../i18n/routing";
import { LibraryPageContent } from "./library-page-content";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	if (!isLocale(locale)) notFound();
	const t = await getTranslations({ locale, namespace: "metadata" });
	return { title: t("libraryTitle"), description: t("libraryDescription") };
}

export default function LibraryPage() {
	return <LibraryPageContent mode="standalone"/>;
}