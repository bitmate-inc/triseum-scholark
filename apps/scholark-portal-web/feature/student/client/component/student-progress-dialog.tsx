"use client";

import { Button } from "@repo/ui/button";
import { Modal } from "@repo/ui/modal";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/student.module.css";
import { useLazyGetUserLibraryItemQuery, type UserLibraryItem } from "../../../library/client/api/library-api";

function ProgressMetrics({ metrics, labels }: {
	metrics?: Record<string, number | null> | null;
	labels?: ReadonlyMap<string, string>;
}) {
	const format = useFormatter();
	if (!metrics || Object.keys(metrics).length === 0) return null;

	return <dl className={styles.progressMetrics}>{Object.entries(metrics).map(([key, value]) =>
		<div key={key}>
			<dt>{labels?.get(key) ?? key}</dt>
			<dd>{value == null ? "—" : format.number(value)}</dd>
		</div>
	)}</dl>;
}

export function StudentProgressDialog({ item }: { item: UserLibraryItem }) {
	const t = useTranslations("library");
	const format = useFormatter();
	const [open, setOpen] = useState(false);
	const [load, request] = useLazyGetUserLibraryItemQuery();
	const details = request.currentData?.itemList[0];
	const grade = details?.gradeResult;
	const progress = details?.progress;
	const laterProgress = grade?.isFinal && progress && Date.parse(progress.updatedAt) > Date.parse(grade.createdAt);
	const sections = details?.gameVersion.progressStructure?.sectionList ?? [];
	const progressByLevel = new Map(progress?.sectionList?.map((level) => [level.sectionIndex, level]));
	const completionPercent = progress?.summary?.completionPercent;
	const hasCompletion = typeof completionPercent === "number" && Number.isFinite(completionPercent);
	const outcome = grade?.content.letterGrade ?? (grade?.content.passFail ? t(grade.content.passFail) : undefined);

	return <>
		<Button variant="ghost" size="sm" className={styles.progressTrigger} type="button" onClick={(event) => {
			event.currentTarget.focus();
			setOpen(true);
			void load(item.id);
		}}>{t("viewProgress")}</Button>
		{open && <Modal className={styles.studentProgressDialog} title={item.game.title} closeLabel={t("closeDetails")} onClose={() => setOpen(false)}>
			{request.isFetching && !details && <p className={styles.progressNotice} role="status">{t("loadingLibrary")}</p>}
			{request.isError && <p className={styles.progressNotice} role="alert">{t("progressDetailsError")} <button type="button" className={styles.progressButton} onClick={() => void load(item.id)}>{t("retryProgressDetails")}</button></p>}
			{details && <div className={styles.progressDetailContent}>
				{grade && <section className={styles.progressGradeCard} data-final={grade.isFinal}>
					<h3 className={styles.progressGradeLabel}>{t(grade.isFinal ? "finalGrade" : "liveGrade")}</h3>
					<p className={styles.progressGradeScore}>{grade.content.scoreGiven == null ? t("gradeUnavailable") : t("gradePoints", {
						earned: format.number(grade.content.scoreGiven),
						total: format.number(grade.content.scoreMaximum),
					})}</p>
					{outcome && <p className={styles.progressGradeOutcome}>{t(grade.isFinal ? "finalGradeOutcome" : "liveGradeOutcome", { outcome })}</p>}
					{grade.content.gradingProgress === "incompatible"
						? <p className={styles.progressDetailNote}>{t("gradeNeedsReview")}</p>
						: !grade.isFinal && <p className={styles.progressDetailNote}>{t(grade.content.gradingProgress === "pending" ? "liveGradeIncomplete" : "liveGradeExplanation")}</p>}
					{!!grade.content.sectionResultList.length && <details className={styles.gradeBreakdown}>
						<summary>{t("gradeDetails")}<ChevronDown aria-hidden="true"/></summary>
						<dl>{grade.content.sectionResultList.map((level) => <div key={level.sectionIndex}>
							<dt>{level.label}</dt>
							<dd>{t("gradePoints", { earned: format.number(level.points), total: format.number(level.pointsPossible) })}</dd>
						</div>)}</dl>
					</details>}
				</section>}
				<section className={styles.progressOverview}>
					<div className={styles.progressOverviewHeading}>
						<h3>{t(laterProgress ? "gameplayAfterGrade" : "progress")}</h3>
						{hasCompletion && <strong>{t("progressPercentage", { percentage: format.number(completionPercent) })}</strong>}
					</div>
					{hasCompletion && <progress className={styles.modalProgressTrack} value={completionPercent} max={100}
						aria-label={t("overallProgress", { gameTitle: item.game.title })}
						aria-valuetext={t("progressPercentage", { percentage: format.number(completionPercent) })}/>}
					<ProgressMetrics metrics={progress?.summary?.metrics}/>
					{!progress && <p className={styles.progressDetailNote}>{t("progressNotReported")}</p>}
				</section>
				{progress && sections.length > 0 && <section className={styles.progressLevels}>
					<h3>{t("progressLevels")}</h3>
					<ul>{sections.map((section) => {
						const level = progressByLevel.get(section.sectionIndex);
						const completed = level?.completed === true || level?.completionPercent === 100;
						const status = completed ? t("progressLevelCompleted") : level?.completionPercent != null
							? t("progressPercentage", { percentage: format.number(level.completionPercent) })
							: level ? t("progressLevelIncomplete") : t("progressUnavailable");

						return <li className={styles.progressLevel} key={section.sectionIndex}>
							<div className={styles.progressLevelHeading}>
								<h4>{section.label}</h4>
								<span className={styles.progressLevelStatus} data-completed={completed}>
									{completed && <CheckCircle2 aria-hidden="true"/>}{status}
								</span>
							</div>
							<ProgressMetrics metrics={level?.metrics} labels={new Map(section.metricList.map(({ key, label }) => [key, label]))}/>
						</li>;
					})}</ul>
				</section>}
			</div>}
		</Modal>}
	</>;
}
