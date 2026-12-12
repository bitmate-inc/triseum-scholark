"use client";

import {
	AlertCircle,
	ArrowRight,
	BookOpen,
	CalendarDays,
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

function StudentGameRow({ item }: { item: UserLibraryItem }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const gradingStatus = useTranslations("instructor.gradingStatus");
	const progress = getProgressPercentage(item);
	const now = useNow();
	const canPlay = item.status === "active" && (!item.gameVersion.supportedUntil || item.gameVersion.supportedUntil >= now.toISOString().slice(0, 10));
	const status = item.status === "active" ? t("sectionAcquired") : item.status === "scheduled" ? t("scheduled") : t("sectionExpired");
	const section = item.section;
	if (!section) return null;

	return (
		<li className={styles.gameRow}>
			<article className={styles.gameItem}>
				<div className={styles.gameIdentity}>
					<h2>{item.game.title}</h2>
					<p className={styles.eyebrow}>{item.gameVersion.publisherVersion}<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/></p>
					<Link className={styles.sectionLink} href={`/section/${section.slug}`}>
						<BookOpen aria-hidden="true"/>{section.name}<ArrowRight aria-hidden="true"/>
					</Link>
					{section.institution && <p className={styles.gameInstitution}>{section.institution.name}</p>}
				</div>
				<div className={styles.progressColumn}>
					<div className={styles.progressHeading}>
						<span>{t("progress")}</span>
						<strong>{progress === undefined ? t("progressUnavailable") : `${progress}%`}</strong>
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
					{item.gradeResult ? <p className={styles.gradeSummary} data-final={item.gradeResult.isFinal}><strong>{t(item.gradeResult.isFinal ? "finalGrade" : "liveGrade")}</strong> · {item.gradeResult.content.scoreGiven == null
						? t("gradeUnavailable")
						: `${formatNumber(item.gradeResult.content.scoreGiven, locale)} / ${formatNumber(item.gradeResult.content.scoreMaximum, locale)}`}{item.gradeResult.content.letterGrade && ` · ${item.gradeResult.content.letterGrade}`}{item.gradeResult.content.passFail && ` · ${t(item.gradeResult.content.passFail)}`} · {gradingStatus(item.gradeResult.content.gradingProgress)}</p> : null}
				</div>
				<dl className={styles.licenseMeta}>
					<div><dt><CalendarDays aria-hidden="true"/>{item.status === "scheduled" ? t("accessStarts") : t("accessEnds")}</dt><dd>{formatDate(item.status === "scheduled" ? item.startAt : item.endAt, locale)}</dd></div>
					<div><dt>{t("licenseStatus")}</dt><dd className={item.status === "active" ? styles.activeStatus : styles.inactiveStatus}>{status}</dd></div>
				</dl>
				<div className={styles.gameAction}>
					{canPlay ? <Link className={styles.runLink} href={`/library/${item.id}/run`}><Play aria-hidden="true"/>{progress !== undefined && progress > 0 ? t("resumeGame") : t("runGame")}</Link> : <Link className={styles.viewSectionLink} href={`/section/${section.slug}`}>{t("viewSection")}<ArrowRight aria-hidden="true"/></Link>}
				</div>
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
					<p>{pageT("sectionDescription")}</p>
				</div>
				{!error && institutions.size > 1 && <label className={styles.institutionSelector}>
					<span>{pageT("institution")}</span>
					<select value={selectedInstitution} onChange={(event) => selectInstitution(event.target.value)}>
						<option value="">{academicT("allInstitutions")}</option>
						{[...institutions].sort(([, first], [, second]) => first.localeCompare(second, locale)).map(([id, name]) => (
							<option key={id} value={id}>{name}</option>
						))}
					</select>
				</label>}
				{!error && institutions.size === 1 && <p className={styles.gameInstitution}>{institutions.values().next().value}</p>}
			</header>

			{isLoading ? <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingLibrary")}</p></div> : null}
			{error ? <div className={styles.state} role="alert"><AlertCircle aria-hidden="true"/><h2>{t("unavailable")}</h2><p>{t("loadFailed")}</p><button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button></div> : null}
			{!isLoading && !error && itemList.length ? (
				<>
					{currentGames.length > 0 && <ol className={styles.gameList}>{currentGames.map((item) => <StudentGameRow item={item} key={item.id}/>)}</ol>}
					{history.length > 0 && <section className={styles.history}>
						{currentGames.length > 0 ? <button aria-controls="game-history" aria-expanded={historyOpen} onClick={() => setShowHistory(!showHistory)} type="button">{t("gameHistory", { count: history.length })}</button> : <h2>{t("gameHistory", { count: history.length })}</h2>}
						<div hidden={!historyOpen} id="game-history">{historyOpen && <ol className={styles.gameList}>{history.map((item) => <StudentGameRow item={item} key={item.id}/>)}</ol>}</div>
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