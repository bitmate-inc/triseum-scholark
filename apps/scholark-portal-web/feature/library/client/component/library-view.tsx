"use client";

import {
	AlertCircle,
	ArrowUpRight,
	BookOpen,
	Gamepad2,
	Play,
	RefreshCw,
	X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";

import styles from "../../../../asset/style/library.module.css";
import { Link } from "../../../../i18n/navigation";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useGetUserLibraryQuery, type UserLibraryItem } from "../api/library-api";

type LibraryMode = "section" | "standalone";
type LibraryStatus = UserLibraryItem["status"];

const statusList: LibraryStatus[] = ["active", "scheduled", "expired"];

function formatDate(value: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}

function formatNumber(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

function shortId(id: string): string {
	return id.replaceAll("-", "").slice(0, 7);
}

function sortLibraryItems<Item extends { createdAt: string; id: string }>(itemList: Item[]): Item[] {
	return [...itemList].sort((firstItem, secondItem) => {
		const createdAtOrder = Date.parse(secondItem.createdAt) - Date.parse(firstItem.createdAt);
		return createdAtOrder || firstItem.id.localeCompare(secondItem.id);
	});
}

function getProgressPercentage(item: UserLibraryItem): number | undefined {
	const completionPercent = item.progress?.summary?.completionPercent;
	if (typeof completionPercent !== "number" || !Number.isFinite(completionPercent)) {
		return undefined;
	}

	return Math.round(Math.max(0, Math.min(100, completionPercent)));
}

function LibraryItemCard({ item }: { item: UserLibraryItem }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const dialogRef = useRef<HTMLDialogElement>(null);
	const progress = item.progress;
	const progressPercentage = getProgressPercentage(item);
	const sectionList = progress?.sectionList ?? [];
	const summaryMetricList = Object.entries(progress?.summary?.metrics ?? {});
	const progressStructure = item.gameVersion.progressStructure;
	const gradeResult = item.gradeResult;
	const itemClassName = item.status === "expired" ? `${styles.item} ${styles.expiredItem}` : styles.item;

	return (
		<article className={itemClassName}>
			<div className={styles.itemIcon}>{item.section ? <BookOpen aria-hidden="true"/> : <Gamepad2 aria-hidden="true"/>}</div>
			<div className={styles.itemMain}>
				<div className={styles.itemHeading}>
					<div><p className={styles.eyebrow}>{item.gameVersion.publisherVersion}<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/></p><Link className={styles.licenseLink} href={`/game/${item.game.slug}`}><div className={styles.titleLine}><h3>{item.game.title}</h3></div></Link></div>
				</div>
				{item.customizationId ? <dl className={styles.facts}>
					<div><dt>{t("customization")}</dt><dd title={t("fullCustomizationId", { id: item.customizationId })}>{shortId(item.customizationId)}</dd></div>
				</dl> : null}
			</div>
			<div className={styles.progressSection}>
				<div className={styles.progressHeading}>
					<span className={styles.progressSummary}>
						{t("progress")}
						<strong>{progressPercentage !== undefined ? `${progressPercentage}%` : t("progressUnavailable")}</strong>
					</span>
				</div>
				{progressPercentage !== undefined ? (
					<div
						className={styles.progressTrack}
						role="progressbar"
						aria-label={t("overallProgress", { gameTitle: item.game.title })}
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={progressPercentage}
						aria-valuetext={t("progressPercentage", { percentage: progressPercentage })}
					>
						<span className={styles.progressFill} style={{ width: `${progressPercentage}%` }}/>
					</div>
				) : null}
				{gradeResult ? <span className={styles.gradeSummary}>{t("grade")}: {gradeResult.content.scoreGiven == null ? t("gradeUnavailable") : `${formatNumber(gradeResult.content.scoreGiven, locale)} / ${formatNumber(gradeResult.content.scoreMaximum, locale)}`}</span> : null}
				{progress || gradeResult ? <button className={styles.detailsButton} onClick={() => dialogRef.current?.showModal()} type="button">{t("progressDetails")}</button> : null}
			</div>
			<div className={styles.actions}>
				<dl className={styles.actionAccess}><dt>{t("access")}</dt><dd>{formatDate(item.startAt, locale)} – {formatDate(item.endAt, locale)}</dd></dl>
				{item.status === "active" ? <Link className={styles.runLink} href={`/library/${item.id}/run`}><Play aria-hidden="true"/>{t("runGame")}</Link> : <span className={styles.expiredAction}>{item.status === "scheduled" ? t("scheduled") : t("expired")}</span>}
			</div>
			<dialog aria-labelledby={`progress-title-${item.id}`} className={styles.detailDialog} onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					dialogRef.current?.close();
				}
			}} ref={dialogRef}>
				<header className={styles.dialogHeader}>
					<div>
						<p className={styles.eyebrow}>{item.section?.name ?? t("standalone")}</p>
						<h2 id={`progress-title-${item.id}`}>{item.game.title}</h2>
						<p>{t("progressDetails")}</p>
					</div>
					<button aria-label={t("closeDetails")} className={styles.closeButton} onClick={() => dialogRef.current?.close()} type="button"><X aria-hidden="true"/></button>
				</header>
				<div className={styles.dialogBody}>
					{progress ? (
						<section className={styles.dialogSection}>
							<div className={styles.progressHeading}>
								<h3>{t("progress")}</h3>
								<strong>{progressPercentage !== undefined ? `${progressPercentage}%` : t("progressUnavailable")}</strong>
							</div>
							{progressPercentage !== undefined ? (
								<div className={styles.progressTrack} role="progressbar" aria-label={t("overallProgress", { gameTitle: item.game.title })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercentage} aria-valuetext={t("progressPercentage", { percentage: progressPercentage })}>
									<span className={styles.progressFill} style={{ width: `${progressPercentage}%` }}/>
								</div>
							) : null}
							{sectionList.length || summaryMetricList.length ? <div className={styles.progressDetails}>
								<p className={styles.progressContext}>{t("progressSchemaVersion", { version: progress.schemaVersion })}</p>
								<ul>
									{sectionList.map((section) => {
										const structureMatches = progressStructure?.schemaVersion === progress.schemaVersion;
										const sectionDefinition = structureMatches
											? progressStructure.sectionList.find((definition) => definition.sectionIndex === section.sectionIndex)
											: undefined;
										const metricDefinitionList = sectionDefinition?.metricList ?? [];
										const metricLineList = metricDefinitionList.map((metric) => {
											const value = section.metrics?.[metric.key];
											const formattedValue = value == null
												? t("progressUnavailable")
												: metric.pointsPossible == null
													? formatNumber(value, locale)
													: `${formatNumber(value, locale)} / ${formatNumber(metric.pointsPossible, locale)}`;
											return `${metric.label}: ${formattedValue}`;
										});
										const unconfiguredMetricLineList = Object.entries(section.metrics ?? {})
											.filter(([key]) => !metricDefinitionList.some((metric) => metric.key === key))
											.map(([key, value]) => `${key}: ${value == null ? t("progressUnavailable") : formatNumber(value, locale)}`);
										if (section.completionPercent != null) {
											metricLineList.push(`${t("sectionCompletion")}: ${formatNumber(section.completionPercent, locale)}%`);
										}

										return (
											<li key={section.sectionIndex}>
												<strong>{sectionDefinition?.label ?? t("sectionIndexFallback", { sectionIndex: section.sectionIndex })}</strong>
												<span>{[...metricLineList, ...unconfiguredMetricLineList].join(" · ") || t("progressUnavailable")}</span>
											</li>
										);
									})}
									{summaryMetricList.length ? (
										<li>
											<strong>{t("summaryMetrics")}</strong>
											<span>{summaryMetricList.map(([key, value]) => `${key}: ${value == null
												? t("progressUnavailable")
												: formatNumber(value, locale)}`).join(" · ")}</span>
										</li>
									) : null}
								</ul>
							</div> : null}
						</section>
					) : null}
					{gradeResult ? (
						<section className={styles.gradeSection}>
							<div className={styles.progressHeading}>
								<span className={styles.progressSummary}>{t("grade")}</span>
								<strong>{gradeResult.content.scoreGiven == null
									? t("gradeUnavailable")
									: `${formatNumber(gradeResult.content.scoreGiven, locale)} / ${formatNumber(gradeResult.content.scoreMaximum, locale)}`}</strong>
							</div>
							<div className={styles.gradeMeta}>
								<span>{t(`gradingStatus.${gradeResult.content.gradingProgress}`)}</span>
								<span>{t("gradingRuleRevision", { revision: gradeResult.ruleRevision })}</span>
							</div>
							{gradeResult.content.sectionResultList.length ? (
								<div className={styles.progressDetails}>
									<h4>{t("gradeDetails")}</h4>
									<ul>
										{gradeResult.content.sectionResultList.map((section) => (
											<li key={section.sectionIndex}>
												<strong>{section.label}</strong>
												<span>{t("gradeSectionValue", {
													percentage: formatNumber(section.percentage, locale),
													points: formatNumber(section.points, locale),
													pointsPossible: formatNumber(section.pointsPossible, locale),
												})}</span>
											</li>
										))}
									</ul>
								</div>
							) : null}
						</section>
					) : null}
				</div>
			</dialog>
		</article>
	);
}

function getSectionGroupList(itemList: UserLibraryItem[]) {
	const groupMap = new Map<string, { section: NonNullable<UserLibraryItem["section"]>; itemList: UserLibraryItem[] }>();
	for (const item of itemList) {
		if (!item.section) {
			continue;
		}
		const group = groupMap.get(item.section.id) ?? { section: item.section, itemList: [] };
		group.itemList.push(item);
		groupMap.set(item.section.id, group);
	}

	return [...groupMap.values()].sort((firstGroup, secondGroup) =>
		firstGroup.section.name.localeCompare(secondGroup.section.name),
	);
}

function LibraryView({ mode = "section" }: { mode?: LibraryMode }) {
	const t = useTranslations("library");
	const { data, error, isLoading, refetch } = useGetUserLibraryQuery();

	if (isLoading) {
		return <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingLibrary")}</p></div>;
	}

	if (error) {
		return <div className={styles.state}><AlertCircle aria-hidden="true"/><h2>{t("unavailable")}</h2><p>{t("loadFailed")}</p><button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button></div>;
	}

	const itemList = data?.itemList ?? [];
	const selectedItemList = itemList.filter((item) => mode === "section" ? Boolean(item.section) : !item.section);
	const statusGroupList = statusList
		.map((status) => ({ status, itemList: sortLibraryItems(selectedItemList.filter((item) => item.status === status)) }))
		.filter((group) => group.itemList.length > 0);

	return (
		<div className={styles.sections}>
			{statusGroupList.length ? statusGroupList.map(({ status, itemList: statusItemList }) => (
				<section className={styles.librarySection} key={status}>
					{status === "expired" || status === "scheduled" ? (
						<div className={styles.statusHeading}>
							<h2>{t(status)}</h2>
							<span>{t("gameCount", { count: statusItemList.length })}</span>
						</div>
					) : null}
					{mode === "section" ? getSectionGroupList(statusItemList).map(({ section, itemList: sectionItemList }) => (
						<div className={styles.sectionGroup} key={`${status}-${section.id}`}>
							<div className={styles.sectionHeading}>
								<h3><Link className={styles.sectionLink} href={`/section/${section.slug}`}>{section.name}</Link></h3>
								<span>{t("gameCount", { count: sectionItemList.length })}</span>
							</div>
							<div className={styles.list}>{sortLibraryItems(sectionItemList).map((item) => <LibraryItemCard item={item} key={item.id}/>)}</div>
						</div>
					)) : (
						<div className={styles.list}>{statusItemList.map((item) => <LibraryItemCard item={item} key={item.id}/>)}</div>
					)}
				</section>
			)) : (
				<div className={styles.empty}>
					<Gamepad2 aria-hidden="true"/>
					<h2>{mode === "section" ? t("noSectionGames") : t("noStandaloneGames")}</h2>
					<p>{mode === "section" ? t("noSectionGamesDescription") : t("noStandaloneGamesDescription")}</p>
					<Link href={mode === "section" ? "/institution" : "/catalog"}>{mode === "section" ? t("exploreInstitution") : t("browseCatalog")} <ArrowUpRight aria-hidden="true"/></Link>
				</div>
			)}
		</div>
	);
}

export { LibraryView };
