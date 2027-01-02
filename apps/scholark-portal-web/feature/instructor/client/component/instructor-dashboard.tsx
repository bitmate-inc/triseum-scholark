"use client";

import {
	ArrowLeft,
	ArrowRight,
	RefreshCw
} from "lucide-react";
import { useLinkStatus } from "next/link";
import {
	useFormatter,
	useLocale,
	useNow,
	useTranslations
} from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import portal from "../../../../asset/style/portal.module.css";
import { Link } from "../../../../i18n/navigation";
import { generatedApi, useInstructorGetSectionListQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useDebouncedValue } from "../../../catalog/client/hook/use-debounced-value";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { portalPageSize, PortalPagination } from "../../../layout/client/component/portal-pagination";
import { InstructorLoading } from "../../shared/instructor-loading";
import { rosterApi } from "../api/instructor-roster-api";
import { sectionTitle } from "./section-title";

function RowAction({ label }: { label: string }) {
	const { pending } = useLinkStatus();
	return <span className={styles.rowAction} aria-busy={pending}>
		{label}{pending ? <RefreshCw className={styles.spin} aria-hidden="true"/> : <ArrowRight aria-hidden="true"/>}
	</span>;
}

function sectionTerm(value: string) {
	return value === "current" || value === "upcoming" || value === "previous" ? value : "all";
}

export function InstructorDashboard({ sectionId, initialSearch, initialTerm }: {
	sectionId?: string;
	initialSearch: string;
	initialTerm: string;
}) {
	const t = useTranslations("instructor");
	const library = useTranslations("library");
	const catalog = useTranslations("catalog");
	const format = useFormatter();
	const locale = useLocale();
	const now = useNow({ updateInterval: 60_000 });
	const [search, setSearch] = useState(initialSearch);
	const [term, setTerm] = useState<ReturnType<typeof sectionTerm>>(sectionTerm(initialTerm));
	const [offset, setOffset] = useState(0);
	const debouncedSearch = useDebouncedValue(search.trim(), 300);
	const prepareSection = generatedApi.usePrefetch("instructorGetSectionList", { ifOlderThan: 10 });
	const prepareGame = rosterApi.usePrefetch("getInstructorRoster", { ifOlderThan: 10 });
	const { currentData, data, isFetching, isError, refetch, fulfilledTimeStamp } = useInstructorGetSectionListQuery(
		sectionId ? { sectionId } : { limit: portalPageSize, offset, search: debouncedSearch, term },
		{ refetchOnMountOrArgChange: 10 },
	);
	const suffix = `?${new URLSearchParams({ q: search, term })}`;
	const sectionList = (sectionId ? currentData : data)?.sectionList ?? [];
	const section = sectionList.find(({ id }) => id === sectionId);
	const date = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short" });

	const busy = isFetching || debouncedSearch !== search.trim();
	if (sectionId && !currentData && isFetching) return <InstructorLoading/>;

	return <main className={portal.page}>
		{sectionId && <nav className={styles.crumb}><Link href={`/instructor${suffix}`}><ArrowLeft size={16} aria-hidden="true"/>{t("sections")}</Link></nav>}
		<header className={portal.heading}>
			<div>
				<h1>{section ? sectionTitle(section) : sectionId ? t("sectionUnavailable") : t("sections")}</h1>
				<p>{section ? [section.institution.name, ...(section.courseList.length > 1 ? section.courseList.map(({ name }) => name) : [])].join(" · ") : !sectionId && t("sectionsDescription")}</p>
			</div>
			{busy && <span className={styles.count} role="status">{catalog("updatingResults")}</span>}
		</header>
		{isError && <p role="alert">{fulfilledTimeStamp ? library("refreshFailed", { date: date(new Date(fulfilledTimeStamp).toISOString()) }) : t("sectionsLoadFailed")} <button className={styles.retryButton} type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
		{!(sectionId ? currentData : data) && isFetching && <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/></div>}
		{data && !sectionId && <>
			<div className={styles.courseFilters}>
				<label>{t("sectionSearch")}<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0); }}/></label>
				<label>{t("term")}<select value={term} onChange={(event) => { setTerm(sectionTerm(event.target.value)); setOffset(0); }}>
					{(["all", "current", "upcoming", "previous"] as const).map((value) => <option value={value} key={value}>{t(value)}</option>)}
				</select></label>
				{data.totalItemCount != null && <p className={styles.count}>{t("sectionCount", { count: data.totalItemCount })}</p>}
			</div>
			<ul className={styles.overviewList} aria-busy={busy}>
				{sectionList.map((item) => {
					const prepare = () => prepareSection({ sectionId: item.id });
					return <li key={item.id}>
						<Link className={styles.overviewRow} onMouseEnter={prepare} onFocus={prepare} onPointerDown={prepare} href={`/instructor/sections/${item.id}${suffix}`}>
							<div><h2>{sectionTitle(item)}</h2><p>{item.institution.name}</p>
								{item.courseList.length > 1 && <p>{item.courseList.map(({ name }) => name).join(" · ")}</p>}</div>
							<div><strong>{t("gameCount", { count: item.sectionGameListingList.length })}</strong><p>{item.sectionGameListingList.slice(0, 3).map(({ gameTitle }) => gameTitle).join(" · ")}{item.sectionGameListingList.length > 3 && " …"}</p></div>
							<RowAction label={t("viewGames")}/>
						</Link>
					</li>;
				})}
			</ul>
			{currentData && !busy && !sectionList.length && (!search.trim() && term === "all"
				? <div className={styles.emptyState}><h2>{t("noSections")}</h2><p>{t("noSectionsDescription")}</p><Link className={styles.openLink} href="/support">{t("setupHelp")}</Link></div>
				: <p className={styles.emptyInline}>{t("noMatches")}</p>)}
			<PortalPagination offset={offset} total={data.totalItemCount ?? 0} onChange={setOffset} busy={busy}/>
		</>}
		{section && <ul className={styles.overviewList}>
			{section.sectionGameListingList.map((listing) => {
				const prepare = () => prepareGame({ sectionId: section.id, listingId: listing.id, offset: 0, search: "", progress: "all", sortBy: "student", sortDirection: "asc" });
				return <li key={listing.id}>
					<Link className={styles.overviewRow} onMouseEnter={prepare} onFocus={prepare} onPointerDown={prepare} href={`/instructor/sections/${section.id}/games/${listing.id}${suffix}`}>
						<div>
							<h2>{listing.gameTitle} <GameVersionSupportBadge supportedUntil={listing.supportedUntil}/></h2>
							<p>{listing.publisherVersion} · {listing.isPreviousRevision ? t("previousListingTerms") : listing.isAvailable ? t("open") : Date.parse(listing.startAt) > now.getTime() ? t("upcoming") : t("closed")}</p>
							<p>{t("accessWindow", { start: date(listing.startAt), end: date(listing.endAt) })}</p>
							<p>{listing.designatedPayor === "institution" ? library("institutionFunded") : listing.price ? formatListingPrice(listing.price, locale) : library("studentPaid")}</p>
						</div>
						<div>
							<strong>{t("studentsWithAccess")} · {listing.studentCount}</strong>
							<p>{t("reporting", { count: listing.reportingCount })}</p>
							<p>{!listing.hasGradingRule ? t("gradingRuleMissing") : listing.isGradingFinalized ? t("gradingFinalized") : Date.parse(listing.endAt) <= now.getTime() ? t("gradingCalculating") : t("gradingLive")}</p>
						</div>
						<RowAction label={t("viewStudents")}/>
					</Link>
				</li>;
			})}
		</ul>}
		{section && !section.sectionGameListingList.length && <p className={styles.emptyInline}>{t("noGames")}</p>}
	</main>;
}
