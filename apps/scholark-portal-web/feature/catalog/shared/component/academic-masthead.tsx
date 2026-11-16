import { Badge } from "@repo/ui/badge";
import { ArrowLeft, Building2 } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type {
	AcademicItem,
	AcademicResource,
	Classroom,
	Course
} from "../model/education";

type AcademicMastheadProps = {
	item: AcademicItem;
	resource: AcademicResource;
	backHref: string;
	backLabel: string;
};

export function AcademicMasthead({ item, resource, backHref, backLabel }: AcademicMastheadProps) {
	const t = useTranslations("academic");
	const course = resource === "course" ? item as Course : undefined;
	const classroom = resource === "classroom" ? item as Classroom : undefined;
	const institutionName = course?.institution.name ?? classroom?.institution.name;

	return (
		<>
			<Link className={styles.backLink} href={backHref}><ArrowLeft aria-hidden="true"/>{backLabel}</Link>
			<section className={styles.academicMasthead}>
				<div className={styles.academicMastheadText}>
					<p className={styles.eyebrow}>{t(`resourceTypes.${resource}`)}</p>
					<h1 className={styles.academicTitle}>{item.name}</h1>
					{item.summary ? <p className={styles.academicSummary}>{item.summary}</p> : null}
					<div className={styles.academicMastheadMeta}>
						{"code" in item ? <Badge variant="secondary">{item.code}</Badge> : null}
						{institutionName ? <span><Building2 aria-hidden="true"/>{institutionName}</span> : null}
					</div>
					{classroom?.courseList.length ? (
						<div className={styles.academicCourseLinks}>
							<span>{t("relatedCourses")}</span>
							{classroom.courseList.map((relatedCourse) => (
								<Link href={`/course/${relatedCourse.slug}`} key={relatedCourse.id}>{relatedCourse.name}</Link>
							))}
						</div>
					) : null}
					{item.description && item.description !== item.summary ? (
						<details className={styles.academicDescription}>
							<summary>{t("aboutResource", { resource: t(`resourceTypes.${resource}`) })}</summary>
							<p>{item.description}</p>
						</details>
					) : null}
				</div>
				{item.cover ? (
					<div className={styles.academicMastheadCover}>
						<Image src={item.cover.src} alt={item.cover.alt} fill priority sizes="(max-width: 680px) 100vw, 240px"/>
					</div>
				) : null}
			</section>
		</>
	);
}