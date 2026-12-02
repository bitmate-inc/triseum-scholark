"use client";

import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import {
	ChevronLeft,
	ChevronRight,
	Search,
	X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { API_BASE_URL } from "../../../api/shared/config/api.config";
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
}: AcademicSearchProps) {
	const t = useTranslations("catalog");
	const singularResource = t(`resource.${resource}`);
	const pluralResource = t(`resources.${resource}`);
	const [query, setQuery] = useState("");
	const [itemList, setItemList] = useState(initialItemList);
	const [totalItemCount, setTotalItemCount] = useState(initialTotalItemCount);
	const [pagination, setPagination] = useState({ query: "", offset: 0 });
	const [settledQuery, setSettledQuery] = useState("");
	const [settledOffset, setSettledOffset] = useState(0);
	const [error, setError] = useState(false);
	const [isFetching, setIsFetching] = useState(false);
	const [retryCount, setRetryCount] = useState(0);
	const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
	const pageOffset = pageSize && pagination.query === debouncedQuery ? pagination.offset : 0;
	const pageNumber = pageSize ? Math.floor(pageOffset / pageSize) : 0;
	const pageCount = pageSize ? Math.ceil(totalItemCount / pageSize) : 0;
	const isSearching = query.trim() !== debouncedQuery || debouncedQuery !== settledQuery || pageOffset !== settledOffset || isFetching;
	const shouldShowSearchContent = !searchOnly || Boolean(query.trim());
	const filterQueryString = new URLSearchParams(filters).toString();

	useEffect(() => {
		if (!debouncedQuery && (!pageSize || pageOffset === 0)) {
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

		void fetch(`${API_BASE_URL}${searchEndpoint ?? `/api/v1/catalog/${resource}`}?${searchParams}`, {
			credentials: "include",
			signal: controller.signal,
		})
			.then(async (response) => {
				if (!response.ok) throw new Error(`Request failed with ${response.status}`);
				return response.json() as Promise<Record<string, unknown>>;
			})
			.then((response) => {
				setItemList(getResponseList(response, resource));
				setTotalItemCount(Number(response.totalItemCount ?? 0));
				setSettledQuery(debouncedQuery);
				setSettledOffset(pageOffset);
			})
			.catch((requestError: unknown) => {
				if (requestError instanceof DOMException && requestError.name === "AbortError") return;
				setError(true);
				setSettledQuery(debouncedQuery);
				setSettledOffset(pageOffset);
			})
			.finally(() => {
				if (!controller.signal.aborted) setIsFetching(false);
			});

		return () => controller.abort();
	}, [debouncedQuery, filterQueryString, initialItemList, initialTotalItemCount, pageOffset, pageSize, resource, retryCount, searchEndpoint]);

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
					placeholder={searchOnly && resource === "section" ? t("searchSectionsPlaceholder") : t("searchResourcePlaceholder", { resource: pluralResource })}
					autoComplete="off"
				/>
				{query ? (
					<Button variant="ghost" size="icon" type="button" onClick={() => setQuery("")} aria-label={t("clearSearch")}>
						<X/>
					</Button>
				) : null}
			</div>
			{shouldShowSearchContent ? <div className={styles.academicSearchResults}>
				<div className={styles.resultsHeader}>
					<p aria-live="polite">{t("resourceCount", { count: totalItemCount, resource: totalItemCount === 1 ? singularResource : pluralResource })}</p>
					<span aria-live={isSearching ? "polite" : undefined} role={isSearching ? "status" : undefined}>
						{isSearching ? t("updatingResults") : debouncedQuery ? t("matchingQuery", { query: debouncedQuery }) : t("allAvailable")}
					</span>
				</div>
				{shouldShowSearchContent && !isSearching && error ? (
					<div className={styles.emptyState} role="alert"><h3>{t("couldNotLoadResource", { resource: pluralResource })}</h3><p>{t("trySearchAgain")}</p><Button onClick={() => setRetryCount((count) => count + 1)} type="button" variant="outline">{t("retry")}</Button></div>
				) : null}
				{shouldShowSearchContent && itemList.length > 0 && (isSearching || !error) ? (
					<ul aria-busy={isSearching} className={styles.academicResultList}>
						{itemList.map((item) => <AcademicCard href={itemHrefBase ? `${itemHrefBase}/${encodeURIComponent(item.slug)}` : undefined} item={item} resource={resource} key={item.id}/>)}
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