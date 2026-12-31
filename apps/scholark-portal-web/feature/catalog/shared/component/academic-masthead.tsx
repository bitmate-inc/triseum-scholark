import { Badge } from "@repo/ui/badge";
import { ArrowLeft, Building2 } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type {
	AcademicItem,
	AcademicResource,
	Course,
	Section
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
	const section = resource === "section" ? item as Section : undefined;
	const institutionName = course?.institution.name ?? section?.institution.name;

	return (
		<>
			<Link className={styles.backLink} href={backHref}><ArrowLeft aria-hidden="true"/>{backLabel}</Link>
			<section className={styles.academicMasthead}>
				<div className={styles.academicMastheadText}>
					<p className={styles.eyebrow}>{t(`resourceTypes.${resource}`)}</p>
					<h1 className={styles.academicTitle}>{item.name}</h1>
					{item.summary ? <p className={styles.academicSummary}>{item.summary}</p> : null}
					<div className={styles.academicMastheadMeta}>
						{"code" in item && item.code && !/^[a-f0-9-]{24,}$/i.test(item.code) ? <Badge variant="secondary">{item.code}</Badge> : null}
						{institutionName ? <span><Building2 aria-hidden="true"/>{institutionName}</span> : null}
					</div>
					{section?.courseList.length ? (
						<div className={styles.academicCourseLinks}>
							<span>{t("relatedCourses")}</span>
							{section.courseList.map((relatedCourse) => (
								<span key={relatedCourse.id}>{relatedCourse.name}</span>
							))}
						</div>
					) : null}
					{section?.instructorList.length ? <p className={styles.academicSummary}>{section.instructorList.map(({ name }) => name).join(" · ")}</p> : null}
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