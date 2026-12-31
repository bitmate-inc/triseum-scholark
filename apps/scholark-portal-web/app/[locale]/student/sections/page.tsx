import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import styles from "../../../../asset/style/student.module.css";
import { AcademicSearch } from "../../../../feature/catalog/client/component/academic-search";
import { RecentInstitutionFinder } from "../../../../feature/student/client/component/recent-institution-finder";
import { isLocale } from "../../../../i18n/routing";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
	const { locale } = await params;
	if (!isLocale(locale)) notFound();
	const t = await getTranslations({ locale, namespace: "metadata" });
	return { title: t("sectionLibraryTitle"), description: t("sectionLibraryDescription") };
}

export default async function StudentSectionFinderPage({ searchParams }: { searchParams: Promise<{ search?: string; q?: string; offset?: string }> }) {
	const { search: view, q, offset } = await searchParams;
	const showInstitutionSearch = view === "institutions";
	const t = await getTranslations("academicPages");

	const search = (
		<>
			<header className={styles.finderHeading}>
				<p className={styles.kicker}>{t("institutionsKicker")}</p>
				<h1>{t("institutionsHeading")}</h1>
				<p>{t("institutionsDescription")}</p>
			</header>
			<section aria-labelledby="student-section-search" className={styles.finderSection}>
				<h2 id="student-section-search">{t("searchInstitutions")}</h2>
				<AcademicSearch
					initialQuery={typeof q === "string" ? q : ""}
					initialOffset={Math.max(0, Number(offset) || 0)}
					supportHref="/support?category=unlisted_institution"
					initialItemList={[]}
					initialTotalItemCount={0}
					itemHrefBase="/student/sections"
					pageSize={20}
					resource="institution"
					searchOnly
				/>
			</section>
		</>
	);

	return <main className={styles.finderPage}>{showInstitutionSearch ? search : <RecentInstitutionFinder>{search}</RecentInstitutionFinder>}</main>;
}