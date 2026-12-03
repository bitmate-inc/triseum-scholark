"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import styles from "../../../../asset/style/instructor.module.css";

export const lmsList = ["Canvas", "Moodle", "Blackboard Learn", "D2L Brightspace", "Google Classroom"];

export function LmsExportSelect() {
	const t = useTranslations("instructor");
	const previewId = useId();

	return (
		<div className={styles.exportPreview}>
			<select aria-describedby={previewId} aria-label={t("exportToLms")} className={styles.exportButton} defaultValue="">
				<option disabled value="">{t("exportToLms")} · {t("preview")}</option>
				{lmsList.map((lms) => <option key={lms} value={lms}>{lms}</option>)}
			</select>
			<small id={previewId}>{t("lmsExportPreview")}</small>
		</div>
	);
}
