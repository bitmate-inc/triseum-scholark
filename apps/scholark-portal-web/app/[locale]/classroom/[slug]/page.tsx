import { ArrowRight, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import styles from "../../../../asset/style/site.module.css";
import { ClassroomGameListingList } from "../../../../feature/catalog/client/component/classroom-game-listing-list";
import { getClassroomGameListingListRequest, getClassroomRequest } from "../../../../feature/catalog/server/request/education.request";
import { AcademicMasthead } from "../../../../feature/catalog/shared/component/academic-masthead";
import { Link } from "../../../../i18n/navigation";
import { isLocale } from "../../../../i18n/routing";

type ClassroomPageProps = { params: Promise<{ slug: string; locale: string }> };

export async function generateMetadata({ params }: ClassroomPageProps): Promise<Metadata> {
	const { slug, locale } = await params;
	if (!isLocale(locale)) notFound();
	const [classroom, t] = await Promise.all([
		getClassroomRequest(slug),
		getTranslations({ locale, namespace: "metadata" }),
	]);
	return classroom ? { title: t("detailTitle", { title: classroom.name }), description: classroom.summary } : {};
}

export default async function ClassroomPage({ params }: ClassroomPageProps) {
	const { slug } = await params;
	const t = await getTranslations("academicPages");
	const classroom = await getClassroomRequest(slug);
	if (!classroom) notFound();
	const instructorList = classroom.instructorList ?? [];

	const { classroomGameListingList } = await getClassroomGameListingListRequest({ classroomId: classroom.id });
	const unlistedGameHref = (course?: { id: string; name: string }) => {
		const supportParams = new URLSearchParams({
			category: "unlisted_game",
			institutionId: classroom.institution.id,
			institutionName: classroom.institution.name,
		});
		if (course) {
			supportParams.set("courseId", course.id);
			supportParams.set("courseName", course.name);
		}
		return `/support?${supportParams}`;
	};

	return (
		<main className={styles.gamePage}>
			<AcademicMasthead item={classroom} resource="classroom" backHref={`/institution/${classroom.institution.slug}`} backLabel={classroom.institution.name}/>
			{instructorList.length ? (
				<section className={styles.instructorSection}>
					<div><p className={styles.kicker}>{t("teachingTeam")}</p><h2>{t("instructors")}</h2></div>
					<ul className={styles.instructorList}>
						{instructorList.slice(0, 4).map((instructor) => (
							<li key={instructor.id}><UserRound aria-hidden="true"/><span>{instructor.name}</span></li>
						))}
					</ul>
				</section>
			) : null}
			<section className={styles.academicSection}>
				<div className={styles.sectionHeading}>
					<div><p className={styles.kicker}>{t("assignedExperiences")}</p><h2>{t("classroomGames")}</h2></div>
					<span>{t("gameCount", { count: classroomGameListingList.length })}</span>
				</div>
				<div className={styles.classroomSupportLinks}>
					{classroom.courseList.length ? classroom.courseList.map((course) => (
						<Link className={styles.textLink} href={unlistedGameHref(course)} key={course.id}>
							{t("requestMissingGameForCourse", { course: course.name })}<ArrowRight aria-hidden="true"/>
						</Link>
					)) : (
						<Link className={styles.textLink} href={unlistedGameHref()}>{t("requestMissingGame")}<ArrowRight aria-hidden="true"/></Link>
					)}
				</div>
				{classroomGameListingList.length ? (
					<ClassroomGameListingList classroomGameListingList={classroomGameListingList}/>
				) : (
					<div className={styles.emptyState}><h3>{t("noGamesAssigned")}</h3><p>{t("noGamesAssignedDescription")}</p></div>
				)}
			</section>
		</main>
	);
}