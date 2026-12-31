"use client";

import { Modal } from "@repo/ui/modal";
import {
	useFormatter,
	useLocale,
	useTranslations
} from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { creditLabel,isCompletionCredit } from "../../../education/shared/grading";
import {
	type InstructorRosterListing,
	type InstructorRosterStudent,
	useLazyGetInstructorRosterQuery
} from "../api/instructor-roster-api";

function formatNumber(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

export function StudentDetailsDialog({ listing, sectionId, student, studentName }: {
	sectionId: string;
	listing: InstructorRosterListing;
	student: InstructorRosterStudent;
	studentName: string;
}) {
	const locale = useLocale();
	const format = useFormatter();
	const t = useTranslations("instructor");
	const library = useTranslations("library");
	const [open, setOpen] = useState(false);
	const [loadDetails, details] = useLazyGetInstructorRosterQuery();
	const fullListing = details.currentData?.sectionGameListingList.find(({ id }) => id === listing.id);
	const fullStudent = fullListing?.studentList.find(({ id }) => id === student.id);
	const progress = fullStudent?.progress ?? student.progress;
	const completion = progress?.summary?.completionPercent;
	const summaryMetricList = Object.entries(progress?.summary?.metrics ?? {});
	const sectionList = progress?.sectionList ?? [];
	const grade = fullStudent ? fullStudent.gradeResult : student.gradeResult;
	const gradingRule = fullListing ? fullListing.gradingRule : listing.gradingRule;
	const valueText = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? formatNumber(value, locale) : t("progressUnavailable");

	return (
		<>
			<button aria-label={t("studentDetailsFor", { studentName })} className={styles.detailsButton} onClick={(event) => { event.currentTarget.focus(); setOpen(true); void loadDetails({ sectionId, listingId: listing.id, studentId: student.id }); }} type="button">{t("viewDetails")}</button>
			{open && <Modal title={studentName} description={<>{listing.gameTitle} · {student.email}</>} closeLabel={library("closeDetails")} onClose={() => setOpen(false)}>
				<div className={styles.dialogBody} aria-busy={details.isFetching}>
					{details.isFetching && <p role="status">{t("loadingStudentDetails")}</p>}
					{details.isError && <p role="alert">{t("studentDetailsLoadFailed")} <button type="button" onClick={() => void loadDetails({ sectionId, listingId: listing.id, studentId: student.id })}>{t("tryAgain")}</button></p>}
					<p className={styles.description}>{t("lastReport")} · {progress ? format.dateTime(new Date(progress.updatedAt), { dateStyle: "medium", timeStyle: "short" }) : t("noReport")}</p>
					<p className={styles.description}>{t("license")} · {t(student.licenseStatus)} · {format.dateTime(new Date(student.startAt), { dateStyle: "medium" })} – {format.dateTime(new Date(student.endAt), { dateStyle: "medium" })}</p>
					<section className={styles.dialogSection}>
						<div className={styles.progressHeading}><h3>{t("progress")}</h3><strong>{completion == null ? t("progressUnavailable") : `${formatNumber(completion, locale)}%`}</strong></div>
						{completion != null ? <div className={styles.progressTrack} role="progressbar" aria-label={t("studentProgress", { studentName })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100, completion))} aria-valuetext={t("progressPercentage", { percentage: formatNumber(completion, locale) })}><span className={styles.progressFill} style={{ width: `${Math.max(0, Math.min(100, completion))}%` }}/></div> : null}
						{progress && (sectionList.length > 0 || summaryMetricList.length > 0) ? (
							<details className={styles.progressDetails}>
								<summary>{library("rawMetrics")}</summary><p className={styles.progressContext}>{t("progressSchemaVersion", { version: progress.schemaVersion })}</p>
								<ul>
									{sectionList.map((section) => {
										const definition = listing.progressStructure?.schemaVersion === progress.schemaVersion
											? listing.progressStructure.sectionList.find((item) => item.sectionIndex === section.sectionIndex)
											: undefined;
										const metricList = definition?.metricList.filter((metric) => metric.key !== "powerScore") ?? [];
										const metricTextList = metricList.map((metric) => {
											const value = section.metrics?.[metric.key];
											const text = valueText(value);
											return `${metric.label}: ${value != null && metric.pointsPossible != null ? `${text} / ${formatNumber(metric.pointsPossible, locale)}` : text}`;
										});
										for (const [key, value] of Object.entries(section.metrics ?? {})) {
											if (key !== "powerScore" && !metricList.some((metric) => metric.key === key)) metricTextList.push(`${key}: ${valueText(value)}`);
										}
										if (section.completionPercent != null) metricTextList.push(`${library("sectionCompletion")}: ${formatNumber(section.completionPercent, locale)}%`);
										return <li key={section.sectionIndex}><strong>{definition?.label ?? library("sectionIndexFallback", { sectionIndex: section.sectionIndex })}</strong><span>{metricTextList.join(" · ") || t("progressUnavailable")}</span></li>;
									})}
									{summaryMetricList.length ? <li><strong>{library("summaryMetrics")}</strong><span>{summaryMetricList.map(([key, value]) => `${key}: ${valueText(value)}`).join(" · ")}</span></li> : null}
								</ul>
							</details>
						) : null}
					</section>
					<section className={styles.gradeSection}>
						<div className={styles.progressHeading}><h3>{grade ? library(grade.isFinal ? "finalGrade" : "liveGrade") : t("grade")}</h3><strong>{grade?.content.scoreGiven == null ? t("gradeUnavailable") : `${formatNumber(grade.content.scoreGiven, locale)} / ${formatNumber(grade.content.scoreMaximum, locale)}`}</strong></div>
						{grade ? (
							<>
								<div className={styles.gradeMeta}>{grade.content.letterGrade && <span>{grade.content.letterGrade}</span>}{grade.content.passFail && <span>{library(isCompletionCredit(gradingRule?.config) ? creditLabel(grade.content.passFail, grade.isFinal) : grade.content.passFail)}</span>}<span>{t(`gradingStatus.${grade.content.gradingProgress}`)}</span></div>
								{grade.content.sectionResultList.length ? <div className={styles.progressDetails}><h4>{library("gradeDetails")}</h4><ul>{grade.content.sectionResultList.map((section) => <li key={section.sectionIndex}><strong>{section.label}</strong><span>{gradingRule?.config.method === "completion_threshold"
									? t(section.percentage === 100 ? "levelWon" : "levelNotWon")
									: library("gradeSectionValue", { points: formatNumber(section.points, locale), pointsPossible: formatNumber(section.pointsPossible, locale), percentage: formatNumber(section.percentage, locale) })}</span></li>)}</ul></div> : null}
							</>
						) : <p>{details.isFetching ? t("loadingStudentDetails") : details.isError ? t("gradeUnavailable") : fullStudent?.gradeCalculationState === "needs_review" ? t("reviewGrade") : fullListing?.isGradeCalculationPending ? t("gradingCalculating") : gradingRule ? t("gradePending") : t("gradingRuleMissing")}</p>}
					</section>
				</div>
			</Modal>}
		</>
	);
}
