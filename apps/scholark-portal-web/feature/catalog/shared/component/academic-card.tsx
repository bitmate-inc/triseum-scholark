import {
	ArrowRight,
	BookOpen,
	Building2
} from "lucide-react";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type {
	AcademicItem,
	AcademicResource,
	Classroom,
	Course
} from "../model/education";

type AcademicCardProps = {
	item: AcademicItem;
	resource: AcademicResource;
};

export function AcademicCard({ item, resource }: AcademicCardProps) {
	const t = useTranslations("academic");
	const course = resource === "course" ? item as Course : undefined;
	const classroom = resource === "classroom" ? item as Classroom : undefined;
	const description = item.summary ?? item.description;
	const eyebrow = course?.code
		?? classroom?.code
		?? t(`resourceTypes.${resource}`);
	const meta = course?.institution.name
		?? classroom?.institution.name
		?? t("exploreCoursesAndClassrooms");

	return (
		<li className={styles.academicResultItem}>
			<Link className={styles.academicResult} href={`/${resource}/${item.slug}`}>
				<div className={styles.academicResultMain}>
					<p className={styles.eyebrow}>{eyebrow}</p>
					<h3>{item.name}</h3>
					{description ? <p className={styles.academicResultDescription}>{description}</p> : null}
				</div>
				<div className={styles.academicResultMeta}>
					<span>{resource === "institution" ? <Building2 aria-hidden="true"/> : <BookOpen aria-hidden="true"/>}{meta}</span>
					<ArrowRight aria-hidden="true"/>
				</div>
			</Link>
		</li>
	);
}