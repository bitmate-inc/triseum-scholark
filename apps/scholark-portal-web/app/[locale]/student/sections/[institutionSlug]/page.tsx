import { Search } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import styles from "../../../../../asset/style/student.module.css";
import { AcademicSearch } from "../../../../../feature/catalog/client/component/academic-search";
import { getInstitutionRequest } from "../../../../../feature/catalog/server/request/education.request";
import { Link } from "../../../../../i18n/navigation";
import { isLocale } from "../../../../../i18n/routing";

type StudentInstitutionSectionPageProps = {
	searchParams: Promise<{ q?: string; offset?: string; availability?: string; from?: string }>;
	params: Promise<{ institutionSlug: string; locale: string }>;
};

export async function generateMetadata({ params }: StudentInstitutionSectionPageProps): Promise<Metadata> {
	const { institutionSlug, locale } = await params;
	if (!isLocale(locale)) notFound();
	const [institution, t] = await Promise.all([
		getInstitutionRequest(institutionSlug),
		getTranslations({ locale, namespace: "metadata" }),
	]);
	return institution ? { title: t("detailTitle", { title: institution.name }), description: institution.summary } : {};
}

export default async function StudentInstitutionSectionPage({ params, searchParams }: StudentInstitutionSectionPageProps) {
	const { institutionSlug } = await params;
	const institution = await getInstitutionRequest(institutionSlug);
	if (!institution) notFound();

	const [t, query] = await Promise.all([getTranslations("academicPages"), searchParams]);
	const backHref = typeof query.from === "string" && query.from.startsWith("/student/sections?") ? query.from : "/student/sections?search=institutions";

	return (
		<main className={styles.finderPage}>
			<header className={`${styles.finderHeading} ${styles.institutionFinderHeading}`}>
				<div>
					<p className={styles.kicker}>{t("activeLearningSpaces")}</p>
					<h1>{institution.name}</h1>
					<p>{institution.summary ?? t("institutionSectionsDescription")}</p>
				</div>
				<Link className={styles.finderLink} href={backHref}>
					<Search aria-hidden="true"/>{t("findAnotherInstitution")}
				</Link>
			</header>
			<section aria-labelledby="institution-section-search" className={styles.finderSection}>
				<h2 id="institution-section-search">{t("searchSections")}</h2>
				<AcademicSearch
					filters={{ institutionId: institution.id }}
					initialQuery={typeof query.q === "string" ? query.q : ""}
					initialOffset={Math.max(0, Number(query.offset) || 0)}
					initialAvailability={query.availability === "closed" ? "closed" : "available"}
					supportHref={`/support?category=unlisted_section&institutionId=${institution.id}&institutionName=${encodeURIComponent(institution.name)}`}
					initialItemList={[]}
					initialTotalItemCount={0}
					pageSize={20}
					resource="section"
					searchEndpoint="/api/v1/catalog/section/finder"
				/>
			</section>
		</main>
	);
}