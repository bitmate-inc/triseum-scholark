"use client";

import { buttonVariants } from "@repo/ui/button";
import {
	ArrowRight,
	BookOpen,
	CalendarDays,
	Play,
	RefreshCw
} from "lucide-react";
import {
	useFormatter,
	useNow,
	useTranslations
} from "next-intl";
import { useEffect, useState } from "react";

import portal from "../../../../asset/style/portal.module.css";
import styles from "../../../../asset/style/student.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { GradeSummary } from "../../../education/shared/grade-summary";
import { isCompletionCredit } from "../../../education/shared/grading";
import { Requirements } from "../../../education/shared/requirements";
import { portalPageSize, PortalPagination } from "../../../layout/client/component/portal-pagination";
import { isPortalId } from "../../../layout/shared/model/portal-id";
import { useGetUserLibraryQuery, type UserLibraryItem } from "../../../library/client/api/library-api";
import { StudentProgressDialog } from "./student-progress-dialog";

function StudentGameRow({ item }: { item: UserLibraryItem }) {
	const t = useTranslations("library");
	const format = useFormatter();
	const now = useNow({ updateInterval: 60_000 });
	const progress = item.progress?.summary?.completionPercent;
	const grade = item.gradeResult;
	const canPlay = item.status === "active" && !!item.gameVersion.runUrl && (!item.gameVersion.supportedUntil || item.gameVersion.supportedUntil >= now.toISOString().slice(0, 10));
	const date = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short" });

	return <li>
		<article>
			<div className={styles.gameItem}>
				<div className={styles.gameIdentity}>
					<h3>{item.game.title} <small>{t("gameVersionLabel", { version: item.gameVersion.publisherVersion })}</small></h3>
					<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/>
					{item.status === "active" && !item.gameVersion.runUrl && <p>{t("missingPlayUrl")}</p>}
					<Requirements rule={item.requirements}/>
					{item.gradingEndAt && <p className={styles.deadline}>
						<CalendarDays size={16} aria-hidden="true"/>
						<span>{t(Date.parse(item.gradingEndAt) <= now.getTime() ? "gradeClosed" : "gradeCutoff")} <strong>{date(item.gradingEndAt)}</strong></span>
					</p>}
				</div>
				<div className={styles.progressColumn}>
					<div className={styles.progressHeading}>
						{progress != null ? <strong>{t("progressPercentage", { percentage: format.number(progress, { maximumFractionDigits: 2 }) })}</strong> : <span>{t("progressUnavailable")}</span>}
						{(item.requirements || grade || item.gradeCalculationState === "needs_review" || item.gradeCalculationState === "pending") &&
							<GradeSummary grade={grade} state={item.gradeCalculationState} credit={isCompletionCredit(item.requirements)} assigned={!!item.requirements} hasReport={!!item.progress}/>}
					</div>
					{progress != null && <progress className={styles.modalProgressTrack} value={progress} max={100} aria-label={t("overallProgress", { gameTitle: item.game.title })}/>}
					{item.progress && <p>{t("lastReport")} · {date(item.progress.updatedAt)}</p>}
				</div>
				<div className={styles.actions}>
					{canPlay && <Link className={buttonVariants({ className: styles.studentGameButton })} href={`/library/${item.id}/run`}><Play aria-hidden="true"/>{t(item.progress ? "resumeGame" : "start")}</Link>}
					<StudentProgressDialog item={item} primary={!canPlay}/>
				</div>
			</div>
			<footer className={styles.accessDate}>{t(item.status === "scheduled" ? "accessStarts" : item.status === "expired" ? "accessEnded" : "accessEnds")} · {date(item.status === "scheduled" ? item.startAt : item.endAt)}</footer>
		</article>
	</li>;
}

function groupBySection(itemList: UserLibraryItem[]) {
	const groupList = new Map<string, UserLibraryItem[]>();
	for (const item of itemList) {
		if (!item.section) continue;
		const group = groupList.get(item.section.id) ?? [];
		group.push(item);
		groupList.set(item.section.id, group);
	}
	return [...groupList.values()];
}

export function StudentPortalView() {
	const { data } = useAuthGetSessionQuery();
	return data ? <StudentLibrary key={data.id} preferenceKey={`scholark:library-institution:${data.id}`}/> : null;
}

function StudentLibrary({ preferenceKey }: { preferenceKey: string }) {
	const page = useTranslations("libraryPage");
	const academic = useTranslations("academicPages");
	const [preference, setPreference] = useState(() => {
		try {
			const stored = window.localStorage.getItem(preferenceKey);
			return stored && !isPortalId(stored) ? null : stored;
		} catch { return null; }
	});
	const t = useTranslations("library");
	const account = useTranslations("account");
	const catalog = useTranslations("catalog");
	const format = useFormatter();
	const [offset, setOffset] = useState(0);
	const [institutionId, setInstitutionId] = useState(preference || undefined);
	const { currentData, data, isError, isFetching, refetch, fulfilledTimeStamp } = useGetUserLibraryQuery(
		{ limit: portalPageSize, offset, institutionId }, { refetchOnMountOrArgChange: true, pollingInterval: 30000 },
	);
	useEffect(() => {
		const refresh = () => { if (!document.hidden) void refetch(); };
		window.addEventListener("focus", refresh);
		document.addEventListener("visibilitychange", refresh);
		return () => {
			window.removeEventListener("focus", refresh);
			document.removeEventListener("visibilitychange", refresh);
		};
	}, [refetch]);
	const institutionList = data?.institutionList ?? [];
	const selected = institutionList.length <= 1 || preference === "" ? ""
		: institutionList.some(({ id }) => id === preference) ? preference!
			: data?.recentInstitutionId ?? "";
	useEffect(() => {
		if (data && selected !== (institutionId ?? "")) {
			setInstitutionId(selected || undefined);
			setOffset(0);
		}
	}, [data, institutionId, selected]);
	const visibleData = currentData ?? data;
	const itemList = visibleData?.itemList.filter(({ section }) => section) ?? [];
	const completed = (item: UserLibraryItem) => item.gradeResult ? item.gradeResult.content.gradingProgress === "fully_graded" : item.progress?.summary?.completed === true;
	const current = itemList.filter(({ status }) => status === "active").sort((a, b) =>
		Number(completed(a)) - Number(completed(b)) || Date.parse(a.gradingEndAt ?? a.endAt) - Date.parse(b.gradingEndAt ?? b.endAt));
	const upcoming = itemList.filter(({ status }) => status === "scheduled").sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
	const previous = itemList.filter(({ status }) => status === "expired");
	return <main className={portal.page}>
		<header className={portal.heading}>
			<h1>{account("myGames")}</h1>
			{institutionList.length > 1 && <label className={styles.institutionSelector}>
				<span>{page("filterByInstitution")}</span>
				<select value={selected} onChange={(event) => {
					setPreference(event.target.value);
					setInstitutionId(event.target.value || undefined);
					setOffset(0);
					try { window.localStorage.setItem(preferenceKey, event.target.value); } catch { /* Applies for this visit. */ }
				}}>
					<option value="">{academic("allInstitutions")}</option>
					{institutionList.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
				</select>
			</label>}
			<Link className={buttonVariants({ variant: "outline" })} href="/student/sections">{account("findSection")}<ArrowRight aria-hidden="true"/></Link>
		</header>
		<div className={styles.refreshState} data-refresh={!!visibleData && !isError}>{isFetching && <p role="status">{visibleData ? catalog("updatingResults") : t("loadingLibrary")} <RefreshCw className={styles.spin} aria-hidden="true" size={16}/></p>}
			{isError && <p role="alert">{fulfilledTimeStamp ? t("refreshFailed", { date: format.dateTime(new Date(fulfilledTimeStamp), { timeStyle: "short" }) }) : t("loadFailed")} <button className={styles.retryButton} onClick={() => void refetch()} type="button">{t("tryAgain")}</button></p>}
		</div>
		{visibleData && offset === 0 && !itemList.length && !isFetching && <div className={styles.emptyState}>
			<h2>{t("noActive")}</h2>
			<p>{t("noSectionGamesDescription")}</p>
		</div>}
		{Object.entries({ current, upcoming, previous }).map(([period, list]) => list.length > 0 && <section key={period} className={styles.period} aria-busy={isFetching}>
			<h2 className={period === "current" && !upcoming.length && !previous.length ? "sr-only" : undefined}>{t(period as "current" | "upcoming" | "previous")}</h2>
			{groupBySection(list).map((group) => {
				const section = group[0]!.section!;
				return <section className={`${portal.panel} ${styles.sectionGroup}`} key={section.id}>
					<header><Link className={styles.sectionLink} href={`/section/${section.slug}?from=games`}><BookOpen aria-hidden="true"/>{section.name}</Link>
						<span>{section.institution?.name}</span></header>
					<ol>{group.map((item) => <StudentGameRow key={item.id} item={item}/>)}</ol>
				</section>;
			})}
		</section>)}
		<PortalPagination offset={offset} total={data?.totalItemCount ?? 0} onChange={setOffset} busy={isFetching}/>
	</main>;
}
