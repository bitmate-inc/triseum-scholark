import {
	ArrowRight,
	BookOpen,
	Building2
} from "lucide-react";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type {
	AcademicResource,
	AcademicSearchItem,
	Course,
	SectionFinderItem
} from "../model/education";

type AcademicCardProps = {
	item: AcademicSearchItem;
	href?: string;
	resource: AcademicResource;
};

export function AcademicCard({ href, item, resource }: AcademicCardProps) {
	const t = useTranslations("academic");
	const course = resource === "course" ? item as Course : undefined;
	const section = resource === "section" ? item as SectionFinderItem : undefined;
	const description = item.summary ?? item.description;
	const eyebrow = course?.code
		?? (section?.code && !/^[a-f0-9-]{24,}$/i.test(section.code) ? section.code : undefined)
		?? t(`resourceTypes.${resource}`);
	const meta = course?.institution.name
		?? section?.institution.name
		?? t("exploreCoursesAndSections");

	return (
		<li className={styles.academicResultItem} id={item.id}>
			<Link className={styles.academicResult} href={href ?? `/${resource}/${item.slug}`}>
				<div className={styles.academicResultMain}>
					<p className={styles.eyebrow}>{eyebrow}</p>
					<h3>{item.name}</h3>
					{section ? <p className={styles.academicResultDescription}>{[
						...section.courseList.map(({ name, code }) => [name, code && !/^[a-f0-9-]{24,}$/i.test(code) ? code : ""].filter(Boolean).join(" · ")),
						...section.instructorList.map(({ name }) => name),
					].join(" · ")}</p> : description ? <p className={styles.academicResultDescription}>{description}</p> : null}
				</div>
				<div className={styles.academicResultMeta}>
					<span>{resource === "institution" ? <Building2 aria-hidden="true"/> : <BookOpen aria-hidden="true"/>}{meta}{section && ` · ${t("gameCount", { count: section.availableGameCount })}`}</span>
					<ArrowRight aria-hidden="true"/>
				</div>
			</Link>
		</li>
	);
}