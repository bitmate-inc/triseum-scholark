"use client";

import {
	ArrowLeft,
	ArrowRight,
	RefreshCw
} from "lucide-react";
import {
	useFormatter,
	useLocale,
	useNow,
	useTranslations
} from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { Link } from "../../../../i18n/navigation";
import { useInstructorGetSectionListQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useDebouncedValue } from "../../../catalog/client/hook/use-debounced-value";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { portalPageSize,PortalPagination } from "../../../layout/client/component/portal-pagination";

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
	const { currentData, data, isFetching, isError, refetch, fulfilledTimeStamp } = useInstructorGetSectionListQuery(
		sectionId ? { sectionId } : { limit: portalPageSize, offset, search: debouncedSearch, term },
		{ refetchOnMountOrArgChange: true },
	);
	const suffix = `?${new URLSearchParams({ q: search, term })}`;
	const sectionList = currentData?.sectionList ?? (!sectionId && isFetching ? data?.sectionList : undefined) ?? [];
	const section = sectionList.find(({ id }) => id === sectionId);
	const date = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeStyle: "short" });

	return <main className={styles.page}>
		{sectionId && <Link className={styles.backLink} href={`/instructor${suffix}`}><ArrowLeft aria-hidden="true"/>{t("sections")}</Link>}
		<header className={styles.pageHeader}>
			<div>
				{section && <p className={styles.description}>{section.institution.name}</p>}
				<h1>{section?.name ?? t("sections")}</h1>
				<p className={styles.description}>{section ? section.courseList.map(({ name }) => name).join(" · ") : t("sectionsDescription")}</p>
			</div>
		</header>
		{isFetching && <p role="status">{catalog("updatingResults")}</p>}
		{isError && <p role="alert">{fulfilledTimeStamp ? library("refreshFailed", { date: date(new Date(fulfilledTimeStamp).toISOString()) }) : t("sectionsLoadFailed")} <button className={styles.retryButton} type="button" onClick={() => void refetch()}>{t("tryAgain")}</button></p>}
		{!(sectionId ? currentData : data) && isFetching && <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/></div>}
		{data && !sectionId && <>
			<div className={styles.rosterFilters}>
				<label>{t("sectionSearch")}<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0); }}/></label>
				<label>{t("term")}<select value={term} onChange={(event) => { setTerm(sectionTerm(event.target.value)); setOffset(0); }}>
					{(["all", "current", "upcoming", "previous"] as const).map((value) => <option value={value} key={value}>{t(value)}</option>)}
				</select></label>
				<p className={styles.count}>{t("sectionCount", { count: data.totalItemCount ?? 0 })}</p>
			</div>
			<ul className={styles.overviewList} aria-busy={isFetching || debouncedSearch !== search.trim()}>
				{sectionList.map((item) => <li key={item.id}>
					<Link className={styles.overviewRow} href={`/instructor/sections/${item.id}${suffix}`}>
						<div><p>{item.institution.name}</p><h2>{item.name}</h2><p>{item.courseList.map(({ name }) => name).join(" · ")}</p></div>
						<div><strong>{t("gameCount", { count: item.sectionGameListingList.length })}</strong><p>{item.sectionGameListingList.map(({ gameTitle }) => gameTitle).join(" · ")}</p></div>
						<ArrowRight aria-hidden="true"/>
					</Link>
				</li>)}
			</ul>
			{currentData && !data.totalItemCount && !search.trim() && term === "all" ? <div className={styles.emptyState}><h2>{t("noSections")}</h2><p>{t("noSectionsDescription")}</p><Link className={styles.openLink} href="/support">{t("setupHelp")}</Link></div> : currentData && !data.totalItemCount && <p className={styles.emptyInline}>{t("noMatches")}</p>}
			<PortalPagination offset={offset} total={data.totalItemCount ?? 0} onChange={setOffset} busy={isFetching || debouncedSearch !== search.trim()}/>
		</>}
		{currentData && sectionId && !section && <p>{t("sectionUnavailable")}</p>}
		{section && <ul className={styles.overviewList}>
			{section.sectionGameListingList.map((listing) => <li key={listing.id}>
				<Link className={styles.overviewRow} href={`/instructor/sections/${section.id}/games/${listing.id}${suffix}`}>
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
					<ArrowRight aria-hidden="true"/>
				</Link>
			</li>)}
		</ul>}
		{section && !section.sectionGameListingList.length && <p className={styles.emptyInline}>{t("noGames")}</p>}
	</main>;
}
