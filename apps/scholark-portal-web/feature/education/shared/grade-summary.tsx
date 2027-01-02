import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import styles from "../../../asset/style/portal.module.css";
import { creditLabel } from "./grading";

type Grade = {
	isFinal: boolean;
	content: {
		scoreGiven?: number | null;
		scoreMaximum: number;
		letterGrade?: string;
		passFail?: "pass" | "fail";
		gradingProgress: string;
	};
};

export function GradeSummary({ grade, state, credit, hasReport, assigned }: {
	grade?: Grade;
	state: string;
	credit: boolean;
	hasReport: boolean;
	assigned: boolean;
}) {
	const t = useTranslations("library");
	const format = useFormatter();
	if (state === "needs_review") return <span>{t("reviewPending")}</span>;
	if (state === "pending") return <span>{t("gradeCalculating")}</span>;
	if (!grade) {
		if (!assigned) return <span>{t("noRule")}</span>;
		return <span>{t(hasReport ? "resultPending" : "gradeNoReport")}</span>;
	}
	const { scoreGiven, scoreMaximum, passFail, letterGrade, gradingProgress } = grade.content;
	if (gradingProgress === "incompatible") return <span>{t("reviewPending")}</span>;
	if (credit && passFail) {
		return <strong className={passFail === "pass" ? styles.earned : undefined}>
			{passFail === "pass" && <Check size={16} aria-hidden="true"/>}
			{t(creditLabel(passFail, grade.isFinal))}
		</strong>;
	}
	const points = scoreGiven == null ? undefined : `${format.number(scoreGiven)} / ${format.number(scoreMaximum)}`;
	const outcome = letterGrade || (passFail && t(passFail)) || points;
	if (!outcome) {
		return <span>{t(grade.isFinal ? "gradeUnavailable" : hasReport ? "resultPending" : "gradeNoReport")}</span>;
	}
	return <span className={styles.result}>
		<strong>{outcome}</strong>
		<small>{t(grade.isFinal ? "finalGrade" : "liveGrade")}</small>
	</span>;
}
