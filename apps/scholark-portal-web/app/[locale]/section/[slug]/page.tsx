import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import styles from "../../../../asset/style/site.module.css";
import { SectionGameListingList } from "../../../../feature/catalog/client/component/section-game-listing-list";
import { getSectionRequest } from "../../../../feature/catalog/server/request/education.request";
import { AcademicMasthead } from "../../../../feature/catalog/shared/component/academic-masthead";
import { Link } from "../../../../i18n/navigation";
import { isLocale } from "../../../../i18n/routing";

type SectionPageProps = { searchParams: Promise<{ from?: string }>; params: Promise<{ slug: string; locale: string }> };

export async function generateMetadata({ params }: SectionPageProps): Promise<Metadata> {
	const { slug, locale } = await params;
	if (!isLocale(locale)) notFound();
	const [section, t] = await Promise.all([
		getSectionRequest(slug),
		getTranslations({ locale, namespace: "metadata" }),
	]);
	return section ? { title: t("detailTitle", { title: section.name }), description: section.summary } : {};
}

export default async function SectionPage({ params, searchParams }: SectionPageProps) {
	const { slug } = await params;
	const t = await getTranslations("academicPages");
	const section = await getSectionRequest(slug);
	if (!section) notFound();
	const { from } = await searchParams;
	const account = await getTranslations("account");
	const backHref = from === "games" ? "/student" : typeof from === "string" && from.startsWith("/student/sections/") && !from.includes("\\") ? from : `/student/sections/${section.institution.slug}`;
	const unlistedGameHref = (course?: { id: string; name: string }) => {
		const supportParams = new URLSearchParams({
			category: "unlisted_game",
			institutionId: section.institution.id,
			institutionName: section.institution.name,
		});
		if (course) {
			supportParams.set("courseId", course.id);
			supportParams.set("courseName", course.name);
		}
		return `/support?${supportParams}`;
	};

	return (
		<main className={styles.gamePage}>
			<AcademicMasthead item={section} resource="section" backHref={backHref} backLabel={account(from === "games" ? "myGames" : "findSection")}/>
			<section className={styles.academicSection}>
				<div className={styles.sectionHeading}>
					<div><p className={styles.kicker}>{t("assignedExperiences")}</p><h2>{t("sectionGames")}</h2></div>
				</div>
				<SectionGameListingList key={section.id} sectionId={section.id}/>
				<div className={styles.sectionSupportLinks}>
					{section.courseList.length ? section.courseList.map((course) => (
						<Link className={styles.textLink} href={unlistedGameHref(course)} key={course.id}>
							{t("requestMissingGameForCourse", { course: course.name })}<ArrowRight aria-hidden="true"/>
						</Link>
					)) : (
						<Link className={styles.textLink} href={unlistedGameHref()}>{t("requestMissingGame")}<ArrowRight aria-hidden="true"/></Link>
					)}
				</div>
			</section>
		</main>
	);
}