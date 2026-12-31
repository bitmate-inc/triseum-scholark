"use client";

import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import {
	ChevronLeft,
	ChevronRight,
	Search,
	X
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link, usePathname } from "../../../../i18n/navigation";
import { AcademicCard } from "../../shared/component/academic-card";
import type { AcademicResource, AcademicSearchItem } from "../../shared/model/education";
import { useDebouncedValue } from "../hook/use-debounced-value";

const SEARCH_DEBOUNCE_MS = 300;

type AcademicSearchProps = {
	resource: AcademicResource;
	initialItemList: AcademicSearchItem[];
	initialTotalItemCount: number;
	filters?: Record<string, string>;
	supportHref?: string;
	searchOnly?: boolean;
	searchEndpoint?: string;
	pageSize?: number;
	itemHrefBase?: string;
	initialQuery?: string;
	initialOffset?: number;
	initialAvailability?: string;
};

function getResponseList(response: Record<string, unknown>, resource: AcademicResource): AcademicSearchItem[] {
	return (response[`${resource}List`] as AcademicSearchItem[] | undefined) ?? [];
}

export function AcademicSearch({
	resource,
	initialItemList,
	initialTotalItemCount,
	filters = {},
	supportHref,
	searchOnly = false,
	searchEndpoint,
	pageSize,
	itemHrefBase,
	initialQuery = "",
	initialOffset = 0,
	initialAvailability = "available",
}: AcademicSearchProps) {
	const t = useTranslations("catalog");
	const format = useFormatter();
	const singularResource = t(`resource.${resource}`);
	const pluralResource = t(`resources.${resource}`);
	const pathname = usePathname();
	const [query, setQuery] = useState(initialQuery);
	const [availability, setAvailability] = useState(initialAvailability);
	const [loadedAt, setLoadedAt] = useState<number>();
	const [itemList, setItemList] = useState(initialItemList);
	const [totalItemCount, setTotalItemCount] = useState(initialTotalItemCount);
	const [pagination, setPagination] = useState({ query: initialQuery, offset: initialOffset });
	const [settledQuery, setSettledQuery] = useState(initialQuery);
	const [settledOffset, setSettledOffset] = useState(initialOffset);
	const [error, setError] = useState(false);
	const [isFetching, setIsFetching] = useState(!searchOnly || !!initialQuery);
	const [retryCount, setRetryCount] = useState(0);
	const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
	const pageOffset = pageSize && pagination.query === debouncedQuery ? pagination.offset : 0;
	const pageNumber = pageSize ? Math.floor(pageOffset / pageSize) : 0;
	const pageCount = pageSize ? Math.ceil(totalItemCount / pageSize) : 0;
	const isSearching = query.trim() !== debouncedQuery || debouncedQuery !== settledQuery || pageOffset !== settledOffset || isFetching;
	const shouldShowSearchContent = !searchOnly || Boolean(query.trim());
	const filterQueryString = new URLSearchParams(resource === "section" ? { ...filters, availability } : filters).toString();
	const returnParams = new URLSearchParams({ q: query, offset: String(pageOffset) });
	if (resource === "section") returnParams.set("availability", availability);
	else returnParams.set("search", "institutions");
	const returnHref = `${pathname}?${returnParams}`;

	useEffect(() => {
		if (searchOnly && !debouncedQuery) {
			setLoadedAt(undefined);
			setItemList(initialItemList);
			setTotalItemCount(initialTotalItemCount);
			setPagination({ query: "", offset: 0 });
			setSettledQuery("");
			setSettledOffset(0);
			setError(false);
			setIsFetching(false);
			return;
		}

		const controller = new AbortController();
		const searchParams = new URLSearchParams(filterQueryString);
		if (debouncedQuery) {
			searchParams.set("q", debouncedQuery);
		}
		if (pageSize) {
			searchParams.set("limit", String(pageSize));
			searchParams.set("offset", String(pageOffset));
		}
		setIsFetching(true);
		setError(false);

		void fetch(`${searchEndpoint ?? `/api/v1/catalog/${resource}`}?${searchParams}`, {
			credentials: "include",
			signal: controller.signal,
		})
			.then(async (response) => {
				if (!response.ok) throw new Error(`Request failed with ${response.status}`);
				return response.json() as Promise<Record<string, unknown>>;
			})
			.then((response) => {
				if (controller.signal.aborted) return;
				if (controller.signal.aborted) return;
				setLoadedAt(Date.now());
				setItemList(getResponseList(response, resource));
				setTotalItemCount(Number(response.totalItemCount ?? 0));
				setSettledQuery(debouncedQuery);
				setSettledOffset(pageOffset);
			})
			.catch((requestError: unknown) => {
				if (controller.signal.aborted || (requestError instanceof DOMException && requestError.name === "AbortError")) return;
				setError(true);
				setSettledQuery(debouncedQuery);
				setSettledOffset(pageOffset);
			})
			.finally(() => {
				if (!controller.signal.aborted) setIsFetching(false);
			});

		return () => controller.abort();
	}, [debouncedQuery, filterQueryString, initialItemList, initialTotalItemCount, pageOffset, pageSize, resource, retryCount, searchEndpoint, searchOnly]);

	useEffect(() => {
		if (!loadedAt || !window.location.hash) return;
		document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "nearest" });
	}, [loadedAt]);

	return (
		<div className={`${styles.academicSearch} ${searchOnly ? styles.academicSearchOnly : ""}`}>
			<div className={styles.searchBar}>
				<Search aria-hidden="true"/>
				<label className={styles.srOnly} htmlFor={`${resource}-search`}>{t("searchResourceLabel", { resource: pluralResource })}</label>
				<Input
					id={`${resource}-search`}
					type="search"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={resource === "section" ? t("searchSectionsPlaceholder") : t("searchResourcePlaceholder", { resource: pluralResource })}
					autoComplete="off"
				/>
				{query ? (
					<Button variant="ghost" size="icon" type="button" onClick={() => setQuery("")} aria-label={t("clearSearch")}>
						<X/>
					</Button>
				) : null}
			</div>
			{resource === "section" && <label className={styles.availability}>{t("availability")}
				<select value={availability} onChange={(event) => {
					setAvailability(event.target.value);
					setPagination({ query: debouncedQuery, offset: 0 });
				}}>
					<option value="available">{t("available")}</option><option value="closed">{t("closed")}</option>
				</select>
			</label>}
			{shouldShowSearchContent ? <div className={styles.academicSearchResults}>
				<div className={styles.resultsHeader}>
					<p aria-live="polite">{loadedAt && t("resourceCount", { count: totalItemCount, resource: totalItemCount === 1 ? singularResource : pluralResource })}</p>
					<span aria-live={isSearching ? "polite" : undefined} role={isSearching ? "status" : undefined}>
						{isSearching ? t("updatingResults") : error ? "" : debouncedQuery ? t("matchingQuery", { query: debouncedQuery }) : t("allAvailable")}
					</span>
				</div>
				{shouldShowSearchContent && !isSearching && error ? (
					<div className={styles.emptyState} role="alert"><h3>{t("couldNotLoadResource", { resource: pluralResource })}</h3><p>{loadedAt ? t("showingPrevious", { date: format.dateTime(new Date(loadedAt), { timeStyle: "short" }) }) : t("trySearchAgain")}</p><Button onClick={() => setRetryCount((count) => count + 1)} type="button" variant="outline">{t("retry")}</Button></div>
				) : null}
				{shouldShowSearchContent && itemList.length > 0 ? (
					<ul aria-busy={isSearching} className={styles.academicResultList}>
						{itemList.map((item) => <AcademicCard href={`${itemHrefBase ?? "/section"}/${encodeURIComponent(item.slug)}?from=${encodeURIComponent(returnHref + "#" + item.id)}`} item={item} resource={resource} key={item.id}/>)}
					</ul>
				) : null}
				{shouldShowSearchContent && pageSize && totalItemCount > pageSize && !error ? (
					<div className={styles.academicPagination}>
						<span>{t("pageStatus", { page: pageNumber + 1, total: pageCount })}</span>
						<div className={styles.academicPaginationActions}>
							<Button disabled={isSearching || pageOffset === 0} onClick={() => setPagination({ query: debouncedQuery, offset: Math.max(0, pageOffset - pageSize) })} size="sm" type="button" variant="outline">
								<ChevronLeft data-icon="inline-start"/>{t("previousPage")}
							</Button>
							<Button disabled={isSearching || pageNumber + 1 >= pageCount} onClick={() => setPagination({ query: debouncedQuery, offset: pageOffset + pageSize })} size="sm" type="button" variant="outline">
								{t("nextPage")}<ChevronRight data-icon="inline-end"/>
							</Button>
						</div>
					</div>
				) : null}
				{shouldShowSearchContent && !isSearching && !error && !itemList.length ? (
					<div className={styles.emptyState}>
						<Search aria-hidden="true"/>
						<h3>{t("noResourceFound", { resource: pluralResource })}</h3>
						<p>{t("tryAnotherSearch")}</p>
						{supportHref ? <Link className={styles.textLink} href={supportHref}>{t("reportMissingResource", { resource: singularResource })}</Link> : null}
					</div>
				) : null}
			</div> : null}
		</div>
	);
}
