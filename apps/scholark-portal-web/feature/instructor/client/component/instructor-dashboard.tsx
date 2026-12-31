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
import { formatListingPrice } from "../../../catalog/shared/model/game";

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
	const [term, setTerm] = useState(initialTerm);
	const { currentData, isFetching, isError, refetch, fulfilledTimeStamp } = useInstructorGetSectionListQuery(undefined, { refetchOnMountOrArgChange: true });
	const suffix = `?${new URLSearchParams({ q: search, term })}`;
	const sectionList = currentData?.sectionList ?? [];
	const section = sectionList.find(({ id }) => id === sectionId);
	const query = search.trim().toLocaleLowerCase(locale);
	const filteredList = sectionList.filter((item) => {
		const listingList = item.sectionGameListingList;
		const isCurrent = listingList.some(({ startAt, endAt }) => Date.parse(startAt) <= now.getTime() && Date.parse(endAt) > now.getTime());
		const period = isCurrent ? "current" : listingList.some(({ startAt }) => Date.parse(startAt) > now.getTime()) ? "upcoming" : "previous";
		return (term === "all" || term === period) && [
			item.name, item.institution.name, ...item.courseList.map(({ name }) => name), ...listingList.map(({ gameTitle }) => gameTitle),
		].some((value) => value.toLocaleLowerCase(locale).includes(query));
	});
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
		{!currentData && isFetching && <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/></div>}
		{currentData && !sectionId && <>
			<div className={styles.rosterFilters}>
				<label>{t("sectionSearch")}<input type="search" value={search} onChange={(event) => setSearch(event.target.value)}/></label>
				<label>{t("term")}<select value={term} onChange={(event) => setTerm(event.target.value)}>
					{(["all", "current", "upcoming", "previous"] as const).map((value) => <option value={value} key={value}>{t(value)}</option>)}
				</select></label>
				<p className={styles.count}>{t("sectionCount", { count: filteredList.length })}</p>
			</div>
			<ul className={styles.overviewList}>
				{filteredList.map((item) => <li key={item.id}>
					<Link className={styles.overviewRow} href={`/instructor/sections/${item.id}${suffix}`}>
						<div><p>{item.institution.name}</p><h2>{item.name}</h2><p>{item.courseList.map(({ name }) => name).join(" · ")}</p></div>
						<div><strong>{t("gameCount", { count: item.sectionGameListingList.length })}</strong><p>{item.sectionGameListingList.map(({ gameTitle }) => gameTitle).join(" · ")}</p></div>
						<ArrowRight aria-hidden="true"/>
					</Link>
				</li>)}
			</ul>
			{!sectionList.length ? <div className={styles.emptyState}><h2>{t("noSections")}</h2><p>{t("noSectionsDescription")}</p><Link className={styles.openLink} href="/support">{t("setupHelp")}</Link></div> : !filteredList.length && <p className={styles.emptyInline}>{t("noMatches")}</p>}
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
