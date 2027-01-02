"use client";

import {
	Banknote,
	CalendarDays,
	ChartColumn,
	RefreshCw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import portal from "../../../../asset/style/portal.module.css";
import styles from "../../../../asset/style/publisher.module.css";
import { MobileSort, SortHeader } from "../../../layout/shared/component/table-sort";
import {
	type PublisherRevenueInterval,
	type PublisherRevenueReportItem,
	type PublisherRevenueTimeSeriesItem,
	useGetPublisherRevenueReportQuery,
	useGetPublisherUsageReportQuery,
} from "../api/publisher-api";

const intervalList: PublisherRevenueInterval[] = ["day", "week", "month", "year"];
const intervalLabelByValue = {
	day: "intervalDay",
	week: "intervalWeek",
	month: "intervalMonth",
	year: "intervalYear",
} as const;

type DateRange = { from: string; to: string };

type RevenueChartSeries = {
	amountList: number[];
	bucketStartAtList: string[];
	currency: string;
};

function formatMoney(minorUnitAmount: number, currency: string, locale: string): string {
	const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
	return formatter.format(minorUnitAmount / 100);
}

function dateToString(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function parseDate(date: string): Date {
	return new Date(`${date}T00:00:00.000Z`);
}

function getRecentDateRange(days = 30): DateRange {
	const toDate = new Date();
	const fromDate = new Date(toDate);
	fromDate.setUTCDate(fromDate.getUTCDate() - days + 1);
	return { from: dateToString(fromDate), to: dateToString(toDate) };
}

function getBucketStart(date: Date, interval: PublisherRevenueInterval): Date {
	const bucketStart = new Date(date);
	if (interval === "week") {
		bucketStart.setUTCDate(bucketStart.getUTCDate() - ((bucketStart.getUTCDay() + 6) % 7));
	} else if (interval === "month") {
		bucketStart.setUTCDate(1);
	} else if (interval === "year") {
		bucketStart.setUTCMonth(0, 1);
	}
	return bucketStart;
}

function getBucketStartList(from: string, to: string, interval: PublisherRevenueInterval): string[] {
	const bucketStartList: string[] = [];
	const endDate = parseDate(to);
	let bucketStart = getBucketStart(parseDate(from), interval);

	while (bucketStart <= endDate) {
		bucketStartList.push(dateToString(bucketStart));
		const nextBucketStart = new Date(bucketStart);
		if (interval === "day") {
			nextBucketStart.setUTCDate(nextBucketStart.getUTCDate() + 1);
		} else if (interval === "week") {
			nextBucketStart.setUTCDate(nextBucketStart.getUTCDate() + 7);
		} else if (interval === "month") {
			nextBucketStart.setUTCMonth(nextBucketStart.getUTCMonth() + 1);
		} else {
			nextBucketStart.setUTCFullYear(nextBucketStart.getUTCFullYear() + 1);
		}
		bucketStart = nextBucketStart;
	}

	return bucketStartList;
}

function getRevenueChartSeries(
	reportList: PublisherRevenueReportItem[],
	timeSeriesList: PublisherRevenueTimeSeriesItem[],
	from: string,
	to: string,
	interval: PublisherRevenueInterval,
): RevenueChartSeries[] {
	const currencySet = new Set([
		...reportList.map(({ currency }) => currency),
		...timeSeriesList.map(({ currency }) => currency),
	]);
	const currencyList = [...currencySet].sort();
	const bucketStartAtList = getBucketStartList(from, to, interval);

	return currencyList.map((currency) => {
		const amountByBucket = new Map<string, number>();
		for (const item of timeSeriesList) {
			if (item.currency === currency) {
				amountByBucket.set(item.bucketStartAt, (amountByBucket.get(item.bucketStartAt) ?? 0) + item.paidSalesMinorUnitAmount + item.institutionRevenueMinorUnitAmount);
			}
		}

		return {
			amountList: bucketStartAtList.map((bucketStartAt) => amountByBucket.get(bucketStartAt) ?? 0),
			bucketStartAtList,
			currency,
		};
	});
}

function getLabelIndexList(length: number): number[] {
	if (length <= 6) {
		return Array.from({ length }, (_, index) => index);
	}

	const step = Math.ceil((length - 1) / 4);
	const indexList = Array.from({ length }, (_, index) => index).filter((index) => index % step === 0);
	if (indexList[indexList.length - 1] !== length - 1) {
		indexList.push(length - 1);
	}
	return indexList;
}

function formatBucketLabel(date: string, interval: PublisherRevenueInterval, locale: string): string {
	const options: Intl.DateTimeFormatOptions = interval === "year"
		? { year: "numeric" }
		: interval === "month"
			? { month: "short", year: "2-digit" }
			: { day: "numeric", month: "short" };
	return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(parseDate(date));
}

function RevenueChart({
	from,
	interval,
	locale,
	series,
	to,
	t,
}: {
	from: string;
	interval: PublisherRevenueInterval;
	locale: string;
	series: RevenueChartSeries;
	to: string;
	t: ReturnType<typeof useTranslations<"publisher">>;
}) {
	const [showValues, setShowValues] = useState(false);
	const chartWidth = 760;
	const chartHeight = 270;
	const left = 96;
	const right = 18;
	const top = 18;
	const bottom = 220;
	const maxAmount = Math.max(...series.amountList, 0);
	const scaleMax = Math.max(100, Math.ceil(maxAmount / 100) * 100);
	const x = (index: number) => left + index / Math.max(series.amountList.length - 1, 1) * (chartWidth - left - right);
	const y = (amount: number) => bottom - amount / scaleMax * (bottom - top);
	const pointList = series.bucketStartAtList.map((bucketStartAt, index) => {
		const amount = series.amountList[index] ?? 0;
		return { amount, bucketStartAt, x: x(index), y: y(amount) };
	});
	const linePath = pointList.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
	const firstPoint = pointList[0];
	const lastPoint = pointList.at(-1);
	const areaPath = firstPoint && lastPoint
		? `${linePath} L ${lastPoint.x} ${bottom} L ${firstPoint.x} ${bottom} Z`
		: "";
	const tickList = [0, scaleMax / 2, scaleMax];
	const labelIndexList = getLabelIndexList(series.bucketStartAtList.length);
	const total = series.amountList.reduce((sum, amount) => sum + amount, 0);

	return (
		<div className={styles.chartPanel}>
			<div className={styles.chartHeading}>
				<span className={styles.currencyLabel}>{series.currency}</span>
				<strong>{formatMoney(total, series.currency, locale)}</strong>
			</div>
			<div className={styles.chartScroll}>
				<svg
					aria-label={t("chartAriaLabel", { currency: series.currency, from, to })}
					className={styles.chart}
					role="img"
					viewBox={`0 0 ${chartWidth} ${chartHeight}`}
				>
					<title>{t("revenueByInterval", { interval: t(intervalLabelByValue[interval]) })}</title>
					<desc>{t("chartDescription", { currency: series.currency, from, to })}</desc>
					{tickList.map((tick) => (
						<g className={styles.chartGrid} key={tick}>
							<line x1={left} x2={chartWidth - right} y1={y(tick)} y2={y(tick)}/>
							<text textAnchor="end" x={left - 12} y={y(tick) + 4}>{formatMoney(tick, series.currency, locale)}</text>
						</g>
					))}
					<path className={styles.chartArea} d={areaPath}/>
					<path className={styles.chartLine} d={linePath}/>
					{pointList.map((point) => (
						<circle className={styles.chartPoint} cx={point.x} cy={point.y} key={point.bucketStartAt} r="3.5">
							<title>{t("chartPoint", {
								date: formatBucketLabel(point.bucketStartAt, interval, locale),
								revenue: formatMoney(point.amount, series.currency, locale),
							})}</title>
						</circle>
					))}
					<g className={styles.chartAxisLabels}>
						{labelIndexList.map((index) => {
							const bucketStartAt = series.bucketStartAtList[index];
							if (!bucketStartAt) {
								return null;
							}

							return (
								<text
									key={bucketStartAt}
									textAnchor={index === 0 ? "start" : index === series.bucketStartAtList.length - 1 ? "end" : "middle"}
									x={x(index)}
									y={chartHeight - 14}
								>
									{formatBucketLabel(bucketStartAt, interval, locale)}
								</text>
							);
						})}
					</g>
				</svg>
			</div>
			<details className={styles.chartValues} onToggle={(event) => setShowValues(event.currentTarget.open)}>
				<summary>{t("chartValues", { currency: series.currency })}</summary>
				{showValues && <div className={styles.tableWrap}>
					<table className={styles.table}>
						<thead><tr><th scope="col">{t("chartDate")}</th><th scope="col">{t("grossSales")}</th></tr></thead>
						<tbody>
							{pointList.map(({ amount, bucketStartAt }) => (
								<tr key={bucketStartAt}>
									<th scope="row">{formatBucketLabel(bucketStartAt, interval, locale)}</th>
									<td>{formatMoney(amount, series.currency, locale)}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>}
			</details>
		</div>
	);
}

const usageColumns = ["game", "learners", "events", "paidAcquisitions", "funded", "lastActivity"] as const;
const revenueColumns = ["game", "paidSales", "institutionRevenue", "grossSales"] as const;
type ReportColumn = typeof usageColumns[number] | typeof revenueColumns[number];

function groupLicensesByGame(reportList: PublisherRevenueReportItem[]) {
	const byGame = new Map<string, PublisherRevenueReportItem>();
	for (const item of reportList) {
		const previous = byGame.get(item.gameId);
		if (!previous) byGame.set(item.gameId, { ...item });
		else {
			previous.paidAcquisitionCount += item.paidAcquisitionCount;
			previous.institutionFundedLicenseCount += item.institutionFundedLicenseCount;
		}
	}
	return [...byGame.values()];
}

export function PublisherDashboard() {
	const locale = useLocale();
	const t = useTranslations("publisher");
	const [dateRange, setDateRange] = useState(() => getRecentDateRange());
	const [draftRange, setDraftRange] = useState(dateRange);
	const [datePreset, setDatePreset] = useState("30");
	const [interval, setInterval] = useState<PublisherRevenueInterval>("day");
	const [gameId, setGameId] = useState("");
	const [view, setView] = useState<"usage" | "revenue">("usage");
	const showUsage = view === "usage";
	const [sort, setSort] = useState<{ field: ReportColumn; ascending: boolean }>({ field: "game", ascending: true });
	const columns = (showUsage ? usageColumns : revenueColumns).map((column) => ({ column, label: t(column) }));
	const sorting = { ...sort, onSort: (field: ReportColumn, ascending: boolean) => setSort({ field, ascending }) };
	const isDraftInvalid = !draftRange.from || !draftRange.to || draftRange.from > draftRange.to;
	const filters = { ...dateRange, interval, gameId: gameId || undefined };
	const revenue = useGetPublisherRevenueReportQuery(filters);
	const usage = useGetPublisherUsageReportQuery(filters);
	const catalog = useGetPublisherRevenueReportQuery({ ...dateRange, interval }, { skip: !gameId });
	const report = revenue.data;
	const activity = usage.data && report && usage.data.gameId === report.gameId
		&& usage.data.from === report.from && usage.data.to === report.to && usage.data.interval === report.interval
		? usage.data : undefined;
	const reportList = report?.reportList ?? [];
	const gameList = [...new Map((gameId ? catalog.data?.reportList : reportList)?.map((item) => [item.gameId, item])).values()];
	const activityByGameId = new Map(activity?.reportList.map((item) => [item.gameId, item]));
	const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
	const date = (value: string) => dateFormatter.format(parseDate(value));
	const periodLabel = report ? `${date(report.from)} – ${date(report.to)}` : `${date(dateRange.from)} – ${date(dateRange.to)}`;
	const total = (key: "institutionFundedLicenseCount" | "paidAcquisitionCount") => reportList.reduce((sum, item) => sum + item[key], 0);
	const currencyList = [...new Set(reportList.map(({ currency }) => currency))];
	const revenueTotal = (currency: string, key: "paidSalesMinorUnitAmount" | "institutionRevenueMinorUnitAmount") =>
		reportList.filter((item) => item.currency === currency).reduce((sum, item) => sum + item[key], 0);
	const chartSeriesList = report?.timeSeriesList.length ? getRevenueChartSeries(reportList, report.timeSeriesList, report.from, report.to, report.interval)
		.filter(({ amountList }) => amountList.some((amount) => amount > 0)) : [];
	const sortedList = (showUsage ? groupLicensesByGame(reportList) : [...reportList]).sort((a, b) => {
		const value = (item: PublisherRevenueReportItem) => ({
			lastActivity: Date.parse(activityByGameId.get(item.gameId)?.lastActivityAt ?? "") || 0,
			grossSales: item.paidSalesMinorUnitAmount + item.institutionRevenueMinorUnitAmount,
			learners: activityByGameId.get(item.gameId)?.learnerCount ?? -1,
			events: activityByGameId.get(item.gameId)?.eventCount ?? -1,
			paidAcquisitions: item.paidAcquisitionCount,
			funded: item.institutionFundedLicenseCount,
			paidSales: item.paidSalesMinorUnitAmount,
			institutionRevenue: item.institutionRevenueMinorUnitAmount,
		});
		const order = sort.field === "game" ? a.gameTitle.localeCompare(b.gameTitle, locale) : value(a)[sort.field] - value(b)[sort.field];
		return (sort.ascending ? order : -order) || a.gameId.localeCompare(b.gameId);
	});
	const activityDate = (value: string | null | undefined) => value
		? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value))
		: "—";
	const metrics = showUsage ? [{
		key: "usage",
		values: [
			[t("learners"), activity?.total.learnerCount.toLocaleString(locale) ?? "—"],
			[t("events"), activity?.total.eventCount.toLocaleString(locale) ?? "—"],
			[t("licenses"), (total("paidAcquisitionCount") + total("institutionFundedLicenseCount")).toLocaleString(locale)],
		],
	}] : currencyList.map((currency) => {
		const paid = revenueTotal(currency, "paidSalesMinorUnitAmount");
		const funded = revenueTotal(currency, "institutionRevenueMinorUnitAmount");
		return {
			key: currency,
			values: [
				[t("grossSales"), formatMoney(paid + funded, currency, locale)],
				[t("paidSales"), formatMoney(paid, currency, locale)],
				[t("institutionRevenue"), formatMoney(funded, currency, locale)],
			],
		};
	});
	const busy = revenue.isFetching || (showUsage && usage.isFetching);

	return (
		<main className={portal.page}>
			<header className={portal.heading}>
				<div>
					<h1>{t("pageTitle")}</h1>
					<p>{periodLabel} · UTC{report?.gameId && ` · ${reportList[0]?.gameTitle ?? ""}`}</p>
				</div>
				<form aria-label={t("filtersLabel")} className={styles.filters} onSubmit={(event) => {
					event.preventDefault();
					if (!isDraftInvalid) setDateRange(draftRange);
				}}>
					<label>
						<span>{t("game")}</span>
						<select value={gameId} onChange={(event) => setGameId(event.target.value)}>
							<option value="">{t("allGames")}</option>
							{gameList.map((item) => <option value={item.gameId} key={item.gameId}>{item.gameTitle} · {item.publisherName}</option>)}
						</select>
					</label>
					<label>
						<span>{t("periodPreset")}</span>
						<select value={datePreset} onChange={(event) => {
							const preset = event.target.value;
							setDatePreset(preset);
							if (!preset) return;
							const range = getRecentDateRange(Number(preset));
							setDraftRange(range);
							setDateRange(range);
						}}>
							<option value="">{t("customDates")}</option>
							<option value="30">{t("lastDays", { days: 30 })}</option>
							<option value="90">{t("lastDays", { days: 90 })}</option>
						</select>
					</label>
					<label>
						<span>{t("intervalLabel")}</span>
						<select value={interval} onChange={(event) => setInterval(event.target.value as PublisherRevenueInterval)}>
							{intervalList.map((option) => <option value={option} key={option}>{t(intervalLabelByValue[option])}</option>)}
						</select>
					</label>
					{!datePreset && <div className={styles.dateFields}>
						<label>
							<span>{t("fromDate")}</span>
							<input
								max={draftRange.to || undefined}
								onChange={(event) => {
									setDatePreset("");
									setDraftRange({ ...draftRange, from: event.target.value });
								}}
								type="date"
								value={draftRange.from}
							/>
						</label>
						<label>
							<span>{t("toDate")}</span>
							<input
								min={draftRange.from || undefined}
								onChange={(event) => {
									setDatePreset("");
									setDraftRange({ ...draftRange, to: event.target.value });
								}}
								type="date"
								value={draftRange.to}
							/>
						</label>
						<button className={styles.applyDates} disabled={isDraftInvalid || (draftRange.from === dateRange.from && draftRange.to === dateRange.to)} type="submit">{t("applyDates")}</button>
					</div>}
				</form>
			</header>
			<div className={portal.tabs} role="group" aria-label={t("pageTitle")}>
				{(["usage", "revenue"] as const).map((tab) => <button key={tab} type="button" aria-pressed={view === tab}
					onClick={() => {
						if (view === tab) return;
						setView(tab);
						setSort({ field: "game", ascending: true });
					}}>
					{tab === "usage" ? <ChartColumn aria-hidden="true"/> : <Banknote aria-hidden="true"/>}{t(tab)}
				</button>)}
			</div>
			{isDraftInvalid ? <p className={styles.rangeError} role="alert">{t("invalidDateRange")}</p> : null}
			<div className={styles.updateState}>
				{busy && <p role="status">{report ? t("updating") : t("loading")}</p>}
				{revenue.isError && <p role="alert">{report && revenue.fulfilledTimeStamp
					? t("refreshFailed", { date: activityDate(new Date(revenue.fulfilledTimeStamp).toISOString()) })
					: t("loadFailed")} <button type="button" className={styles.retryButton} onClick={() => void revenue.refetch()}>{t("tryAgain")}</button></p>}
				{showUsage && usage.isError && <p role="alert">{activity && usage.fulfilledTimeStamp
					? t("refreshFailed", { date: activityDate(new Date(usage.fulfilledTimeStamp).toISOString()) })
					: t("unavailableUsage")} <button type="button" className={styles.retryButton} onClick={() => void usage.refetch()}>{t("tryAgain")}</button></p>}
			</div>
			{!report && revenue.isFetching && <div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/></div>}
			{report && !reportList.length && <div className={styles.emptyState}><h3>{t("emptyTitle")}</h3><p>{t("emptyDescription")}</p></div>}
			{report && reportList.length > 0 && <>
				<section aria-label={t(view)} aria-busy={busy} className={portal.panel}>
					{metrics.map(({ key, values }) => <dl className={styles.metrics} key={key}>
						{values.map(([label, amount]) => <div key={label}>
							<dt>{label}{!showUsage && currencyList.length > 1 && ` · ${key}`}</dt>
							<dd>{amount}</dd>
						</div>)}
					</dl>)}
					<div className={styles.mobileSort}><MobileSort {...sorting} columnList={columns}/></div>
					<table className={`${portal.table} ${styles.report}`} aria-label={t("byGame")}>
						<thead><tr>
							{columns.map(({ column, label }) => <SortHeader key={column} {...sorting} column={column} label={label} defaultAscending={column === "game"}/>)}
						</tr></thead>
						<tbody>{sortedList.map((item) => {
							const gameActivity = activityByGameId.get(item.gameId);
							return <tr key={`${item.gameId}:${item.currency}`}>
								<th scope="row">{item.gameTitle}<p>{item.publisherName}{!showUsage && ` · ${item.currency}`}</p></th>
								{showUsage ? <>
									<td data-label={t("learners")}>{gameActivity?.learnerCount.toLocaleString(locale) ?? "—"}</td>
									<td data-label={t("events")}>{gameActivity?.eventCount.toLocaleString(locale) ?? "—"}</td>
									<td data-label={t("paidAcquisitions")}>{item.paidAcquisitionCount.toLocaleString(locale)}</td>
									<td data-label={t("funded")}>{item.institutionFundedLicenseCount.toLocaleString(locale)}</td>
									<td data-label={t("lastActivity")}>{activityDate(gameActivity?.lastActivityAt)}</td>
								</> : <>
									<td data-label={t("paidSales")}>{formatMoney(item.paidSalesMinorUnitAmount, item.currency, locale)}</td>
									<td data-label={t("institutionRevenue")}>{formatMoney(item.institutionRevenueMinorUnitAmount, item.currency, locale)}</td>
									<td data-label={t("grossSales")}>{formatMoney(item.paidSalesMinorUnitAmount + item.institutionRevenueMinorUnitAmount, item.currency, locale)}</td>
								</>}
							</tr>;
						})}</tbody>
					</table>
				</section>
				<p className={styles.metricNote}>{t(showUsage ? "usageNote" : "revenueNote")}</p>
				{showUsage && activity && <section className={`${portal.panel} ${styles.revenueSection}`}>
					<div className={styles.sectionHeader}><h2>{t("activity")}</h2></div>
					{activity.total.lastActivityAt && <p>{t("lastActivity")} · {activityDate(activity.total.lastActivityAt)} UTC</p>}
					{activity.timeSeriesList.length ? <details className={styles.chartValues}>
						<summary>{t("reported")}</summary>
						<table className={styles.table}>
							<thead><tr><th>{t("chartDate")}</th><th>{t("learners")}</th><th>{t("events")}</th></tr></thead>
							<tbody>{activity.timeSeriesList.map((bucket) => <tr key={bucket.bucketStartAt}>
								<th scope="row">{date(bucket.bucketStartAt)}</th>
								<td data-label={t("learners")}>{bucket.learnerCount.toLocaleString(locale)}</td>
								<td data-label={t("events")}>{bucket.eventCount.toLocaleString(locale)}</td>
							</tr>)}</tbody>
						</table>
					</details> : <p className={styles.emptyState}>{t("noEvents")}</p>}
				</section>}
				{!showUsage && <section className={`${portal.panel} ${styles.revenueSection}`}>
					<div className={styles.sectionHeader}>
						<h2><CalendarDays aria-hidden="true"/>{t("revenueOverTime")}</h2>
					</div>
					{chartSeriesList.length ? <div className={styles.chartList}>
						{chartSeriesList.map((series) => <RevenueChart
							from={report.from} to={report.to} interval={report.interval} key={series.currency} locale={locale} series={series} t={t}
						/>)}
					</div> : <p className={styles.emptyState}>{t("noRevenue")}</p>}
				</section>}
			</>}
		</main>
	);
}
