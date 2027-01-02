"use client";

import { useFormatter, useTranslations } from "next-intl";

import styles from "../../../../asset/style/instructor.module.css";
import portal from "../../../../asset/style/portal.module.css";
import { useGetInstructorProgressStatisticsQuery } from "../api/instructor-roster-api";

export function ClassProgress({ sectionId, listingId }: { sectionId: string; listingId: string }) {
	const t = useTranslations("instructor");
	const format = useFormatter();
	const { currentData: data, isError, isFetching, refetch } = useGetInstructorProgressStatisticsQuery({ sectionId, listingId }, { pollingInterval: 30000 });
	const total = data?.studentCount ?? 0;
	const levels = data?.levels ?? [];
	const step = Math.max(1, Math.ceil(total / 6));
	const ticks = Array.from({ length: Math.ceil(total / step) }, (_, index) => index * step)
		.filter((tick) => total - tick >= step / 2);
	return <section className={portal.panel} aria-label={t("classProgress")} aria-busy={isFetching}>
		<header className={styles.chartHeader}>
			<h2>{t("completionByLevel")}</h2>
			{data && <span>{t("studentsReporting", { count: data.reportingCount, total })}</span>}
		</header>
		{!data && isFetching && <p className={styles.emptyInline} role="status">{t("loadingSection")}</p>}
		{isError && <p className={styles.emptyInline} role="alert">{t("sectionLoadFailed")} <button type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
		{data && (total && levels.length ? <figure className={styles.chart}>
			<figcaption><span>{t("students")}</span><span className={styles.chartLegend}>{t("chartTotalStudents", { count: total })}</span></figcaption>
			<div className={styles.chartScroll} tabIndex={0} role="group" aria-label={t("completionByLevel")}>
				<div className={styles.plot} style={{ minWidth: levels.length * 52 }}>
					{[...ticks, total].map((n) => <div key={n} className={styles.tick} data-total={n === total} aria-hidden="true" style={{ bottom: `${100 * n / total}%` }}><span>{format.number(n)}</span></div>)}
					{levels.map(({ sectionIndex, label, completedCount }) =>
						<div className={styles.column} key={sectionIndex}>
							<span className={styles.srOnly}>{label} · {t("studentsCompleted", { count: completedCount, total })}</span>
							<div aria-hidden="true" className={styles.bar} style={{ height: `${100 * completedCount / total}%` }}><b>{format.number(completedCount)}</b></div>
							<span className={styles.chartLabel} aria-hidden="true" title={label}>{label}</span>
						</div>
					)}
				</div>
			</div>
		</figure> : <p className={styles.emptyInline}>{total ? t("noClassProgress") : t("noStudents")}</p>)}
	</section>;
}
