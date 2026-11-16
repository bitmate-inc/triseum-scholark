"use client";

import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { API_BASE_URL } from "../../../api/shared/config/api.config";
import { AcademicCard } from "../../shared/component/academic-card";
import type { AcademicItem, AcademicResource } from "../../shared/model/education";
import { useDebouncedValue } from "../hook/use-debounced-value";

const SEARCH_DEBOUNCE_MS = 300;

type AcademicSearchProps = {
	resource: AcademicResource;
	initialItemList: AcademicItem[];
	initialTotalItemCount: number;
	filters?: Record<string, string>;
	supportHref?: string;
	searchOnly?: boolean;
};

function getResponseList(response: Record<string, unknown>, resource: AcademicResource): AcademicItem[] {
	return (response[`${resource}List`] as AcademicItem[] | undefined) ?? [];
}

export function AcademicSearch({
	resource,
	initialItemList,
	initialTotalItemCount,
	filters = {},
	supportHref,
	searchOnly = false,
}: AcademicSearchProps) {
	const t = useTranslations("catalog");
	const singularResource = t(`resource.${resource}`);
	const pluralResource = t(`resources.${resource}`);
	const [query, setQuery] = useState("");
	const [itemList, setItemList] = useState(initialItemList);
	const [totalItemCount, setTotalItemCount] = useState(initialTotalItemCount);
	const [error, setError] = useState(false);
	const [isFetching, setIsFetching] = useState(false);
	const [retryCount, setRetryCount] = useState(0);
	const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
	const isSearching = query.trim() !== debouncedQuery || isFetching;
	const filterQueryString = new URLSearchParams(filters).toString();

	useEffect(() => {
		if (!debouncedQuery) {
			setItemList(initialItemList);
			setTotalItemCount(initialTotalItemCount);
			setError(false);
			setIsFetching(false);
			return;
		}

		const controller = new AbortController();
		const searchParams = new URLSearchParams(filterQueryString);
		searchParams.set("q", debouncedQuery);
		setIsFetching(true);
		setError(false);

		void fetch(`${API_BASE_URL}/api/v1/catalog/${resource}?${searchParams}`, {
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
			})
			.catch((requestError: unknown) => {
				if (requestError instanceof DOMException && requestError.name === "AbortError") return;
				setError(true);
			})
			.finally(() => {
				if (!controller.signal.aborted) setIsFetching(false);
			});

		return () => controller.abort();
	}, [debouncedQuery, filterQueryString, initialItemList, initialTotalItemCount, resource, retryCount]);

	return (
		<div className={styles.academicSearch}>
			<div className={styles.searchBar}>
				<Search aria-hidden="true"/>
				<label className={styles.srOnly} htmlFor={`${resource}-search`}>{t("searchResourceLabel", { resource: pluralResource })}</label>
				<Input
					id={`${resource}-search`}
					type="search"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder={searchOnly && resource === "classroom" ? t("searchClassroomsPlaceholder") : t("searchResourcePlaceholder", { resource: pluralResource })}
					autoComplete="off"
				/>
				{query ? (
					<Button variant="ghost" size="icon" type="button" onClick={() => setQuery("")} aria-label={t("clearSearch")}>
						<X/>
					</Button>
				) : null}
			</div>
			{(!searchOnly || query.trim()) && !isSearching ? <div className={styles.resultsHeader}>
				<p aria-live="polite">{t("resourceCount", { count: totalItemCount, resource: totalItemCount === 1 ? singularResource : pluralResource })}</p>
				<span>{debouncedQuery ? t("matchingQuery", { query: debouncedQuery }) : t("allAvailable")}</span>
			</div> : null}
			{searchOnly && !query.trim() ? null : isSearching ? (
				<p className={styles.resultsHeader} role="status">{t("updatingResults")}</p>
			) : error ? (
				<div className={styles.emptyState} role="alert"><h3>{t("couldNotLoadResource", { resource: pluralResource })}</h3><p>{t("trySearchAgain")}</p><Button onClick={() => setRetryCount((count) => count + 1)} type="button" variant="outline">{t("retry")}</Button></div>
			) : itemList.length ? (
				<ul className={styles.academicResultList}>
					{itemList.map((item) => <AcademicCard item={item} resource={resource} key={item.id}/>)}
				</ul>
			) : (
				<div className={styles.emptyState}>
					<Search aria-hidden="true"/>
					<h3>{t("noResourceFound", { resource: pluralResource })}</h3>
					<p>{t("tryAnotherSearch")}</p>
					{supportHref ? <Link className={styles.textLink} href={supportHref}>{t("reportMissingResource", { resource: singularResource })}</Link> : null}
				</div>
			)}
		</div>
	);
}