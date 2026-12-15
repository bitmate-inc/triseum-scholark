"use client";

import { buttonVariants } from "@repo/ui/button";
import {
	AlertCircle,
	ArrowRight,
	BookOpen,
	CalendarDays,
	ChevronDown,
	Play,
	RefreshCw
} from "lucide-react";
import {
	useLocale,
	useNow,
	useTranslations
} from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/student.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useGetUserLibraryQuery, type UserLibraryItem } from "../../../library/client/api/library-api";
import { getRecentInstitution } from "./get-recent-institution";
import { StudentProgressDialog } from "./student-progress-dialog";

function formatDate(value: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
}

function formatNumber(value: number, locale: string): string {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

function getProgressPercentage(item: UserLibraryItem): number | undefined {
	const completionPercent = item.progress?.summary?.completionPercent;
	if (typeof completionPercent !== "number" || !Number.isFinite(completionPercent)) return undefined;

	return Math.round(Math.max(0, Math.min(100, completionPercent)));
}

function StudentGameRow({ item, showInstitution }: { item: UserLibraryItem; showInstitution: boolean }) {
	const locale = useLocale();
	const t = useTranslations("library");

	const progress = getProgressPercentage(item);
	const now = useNow();
	const canPlay = item.status === "active" && (!item.gameVersion.supportedUntil || item.gameVersion.supportedUntil >= now.toISOString().slice(0, 10));
	const section = item.section;
	if (!section) return null;

	return (
		<li className={styles.gameRow}>
			<article className={styles.gameItem}>
				<div className={styles.gameIdentity}>
					<h2>{item.game.title}</h2>
					<p className={styles.eyebrow}>{t("gameVersionLabel", { version: item.gameVersion.publisherVersion })}<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/></p>
					<div className={styles.gameContext}>
						<Link className={styles.sectionLink} href={`/section/${section.slug}`}>
							<BookOpen aria-hidden="true"/>{section.name}
						</Link>
						{showInstitution && section.institution && <span>{section.institution.name}</span>}
					</div>
					<p className={styles.accessDate}>
						<CalendarDays aria-hidden="true"/>
						<span>{t(item.status === "scheduled" ? "accessStarts" : "accessEnds")} {formatDate(item.status === "scheduled" ? item.startAt : item.endAt, locale)}</span>
					</p>
				</div>
				<div className={styles.progressColumn}>
					<div className={styles.progressHeading}>
						{progress !== undefined
							? <strong>{t("progressPercentage", { percentage: formatNumber(progress, locale) })}</strong>
							: <span>{item.progress ? t("progress") : t("progressNotReported")}</span>}
					</div>
					{progress === undefined ? null : <div
						className={styles.progressTrack}
						role="progressbar"
						aria-label={t("overallProgress", { gameTitle: item.game.title })}
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={progress}
						aria-valuetext={t("progressPercentage", { percentage: progress })}
					>
						<span style={{ width: `${progress}%` }}/>
					</div>}
				</div>
				{item.gradeResult && <div className={styles.gradeSummary} data-final={item.gradeResult.isFinal}>
					<span>{t(item.gradeResult.isFinal ? "finalGrade" : "liveGrade")}</span>
					<strong>{item.gradeResult.content.scoreGiven == null ? t("gradeUnavailable") : t("gradePoints", {
						earned: formatNumber(item.gradeResult.content.scoreGiven, locale),
						total: formatNumber(item.gradeResult.content.scoreMaximum, locale),
					})}</strong>
				</div>}
				{canPlay ? <Link className={buttonVariants({ size: "sm", className: styles.studentGameButton })} href={`/library/${item.id}/run`}><Play aria-hidden="true"/>{progress !== undefined && progress > 0 ? t("resumeGame") : t("runGame")}</Link> : <Link className={buttonVariants({ size: "sm", variant: "outline", className: styles.studentGameButton })} href={`/section/${section.slug}`}>{t("viewSection")}<ArrowRight aria-hidden="true"/></Link>}
				{item.progress && <StudentProgressDialog item={item}/>}
			</article>
		</li>
	);
}

export function StudentPortalView() {
	const { data: user } = useAuthGetSessionQuery();
	return user ? <StudentLibrary key={user.id} preferenceKey={`scholark:library-institution:${user.id}`}/> : null;
}

function StudentLibrary({ preferenceKey }: { preferenceKey: string }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const pageT = useTranslations("libraryPage");
	const accountT = useTranslations("account");
	const academicT = useTranslations("academicPages");
	const { data, error, isLoading, refetch } = useGetUserLibraryQuery(undefined, { refetchOnMountOrArgChange: true, pollingInterval: 30000 });
	const [preference, setPreference] = useState(() => {
		try {
			return window.localStorage.getItem(preferenceKey);
		} catch {
			return null;
		}
	});
	const sectionGames = data?.itemList.filter((item) => item.section) ?? [];
	const institutions = new Map<string, string>();
	for (const game of sectionGames) {
		const institution = game.section?.institution;
		if (institution) institutions.set(institution.id, institution.name);
	}
	const hasValidPreference = preference === "" || (preference !== null && institutions.has(preference));
	const selectedInstitution = hasValidPreference ? preference : getRecentInstitution(sectionGames)?.id ?? "";
	const itemList = selectedInstitution
		? sectionGames.filter((item) => item.section?.institution?.id === selectedInstitution)
		: sectionGames;

	const currentGames = itemList.filter((item) => item.status !== "expired");
	const history = itemList.filter((item) => item.status === "expired");
	const [showHistory, setShowHistory] = useState(false);
	const historyOpen = showHistory || currentGames.length === 0;

	function selectInstitution(id: string) {
		setPreference(id);
		setShowHistory(false);
		try {
			window.localStorage.setItem(preferenceKey, id);
		} catch {
			// The selection still applies for this visit.
		}
	}

	return (
		<main className={styles.page}>
			<header className={styles.pageHeader}>
				<div>
					<h1>{pageT("sectionTitle")}</h1>
				</div>
				{data && !error && <label className={styles.institutionSelector}>
					<span>{pageT("filterByInstitution")}</span>
					<select value={selectedInstitution} disabled={!institutions.size} onChange={(event) => selectInstitution(event.target.value)}>
						<option value="">{academicT("allInstitutions")}</option>
						{[...institutions].sort(([, first], [, second]) => first.localeCompare(second, locale)).map(([id, name]) => (
							<option key={id} value={id}>{name}</option>
						))}
					</select>
				</label>}
			</header>

			{isLoading ? <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingLibrary")}</p></div> : null}
			{error ? <div className={styles.state} role="alert"><AlertCircle aria-hidden="true"/><h2>{t("unavailable")}</h2><p>{t("loadFailed")}</p><button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button></div> : null}
			{!isLoading && !error && itemList.length ? (
				<>
					{currentGames.length > 0 && <ol className={styles.gameList}>{currentGames.map((item) => <StudentGameRow item={item} showInstitution={!selectedInstitution && institutions.size > 1} key={item.id}/>)}</ol>}
					{history.length > 0 && <section className={styles.history}>
						{currentGames.length > 0 ? <button aria-controls="game-history" aria-expanded={historyOpen} onClick={() => setShowHistory(!showHistory)} type="button">{t("gameHistory", { count: history.length })}<ChevronDown aria-hidden="true"/></button> : <h2>{t("gameHistory", { count: history.length })}</h2>}
						<div hidden={!historyOpen} id="game-history">{historyOpen && <ol className={styles.gameList}>{history.map((item) => <StudentGameRow item={item} showInstitution={!selectedInstitution && institutions.size > 1} key={item.id}/>)}</ol>}</div>
					</section>}
				</>
			) : null}
			{!isLoading && !error && !itemList.length ? (
				<div className={styles.emptyState}>
					<BookOpen aria-hidden="true"/>
					<h2>{t("noSectionGames")}</h2>
					<p>{t("noSectionGamesDescription")}</p>
					<Link className={styles.finderLink} href="/student/sections">{accountT("findSection")}<ArrowRight aria-hidden="true"/></Link>
				</div>
			) : null}
		</main>
	);
}