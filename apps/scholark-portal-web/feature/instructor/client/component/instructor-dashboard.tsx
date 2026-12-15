"use client";

import {
	AlertCircle,
	ArrowUpRight,
	RefreshCw
} from "lucide-react";
import { useNow, useTranslations } from "next-intl";

import styles from "../../../../asset/style/instructor.module.css";
import { Link } from "../../../../i18n/navigation";
import { type InstructorSectionListItemResponseDto, useInstructorGetSectionListQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { LmsExportSelect } from "./lms-export-select";

type InstructorSectionListItemWithGames = InstructorSectionListItemResponseDto & {
	courseList: Array<{ id: string; name: string }>;
	sectionGameListingList: Array<{ id: string; gameTitle: string; publisherVersion: string; supportedUntil?: string; isPreviousRevision?: boolean }>;
};

export function InstructorDashboard({ groupByCourse }: { groupByCourse: boolean }) {
	const t = useTranslations("instructor");
	const today = useNow({ updateInterval: 60_000 }).toISOString().slice(0, 10);
	const { data, error, isLoading, refetch } = useInstructorGetSectionListQuery();

	if (isLoading) {
		return <main className={styles.page}><div className={styles.state}><RefreshCw className={styles.spin} aria-hidden="true"/><p>{t("loadingGames")}</p></div></main>;
	}

	if (error) {
		return (
			<main className={styles.page}>
				<div className={styles.state} role="alert">
					<AlertCircle aria-hidden="true"/>
					<h1>{t("gamesUnavailable")}</h1>
					<p>{t("gamesLoadFailed")}</p>
					<button className={styles.retryButton} onClick={() => refetch()} type="button">{t("tryAgain")}</button>
				</div>
			</main>
		);
	}

	const sectionList = (data?.sectionList ?? []) as InstructorSectionListItemWithGames[];
	const gameList = sectionList.flatMap((section) => section.sectionGameListingList.map((listing) => ({ listing, section })));

	const courseGroups = new Map<string, { heading: string; games: typeof gameList }>();
	if (groupByCourse) {
		for (const game of gameList) {
			const { section } = game;
			const courses = section.courseList.length ? section.courseList : [{ id: "", name: t("courseUnavailable") }];
			for (const course of courses) {
				const key = `${section.institution.id}:${course.id}`;
				const group = courseGroups.get(key);
				if (group) group.games.push(game);
				else courseGroups.set(key, { heading: `${section.institution.name} · ${course.name}`, games: [game] });
			}
		}
	}

	function renderGames(games: typeof gameList) {
		const unsupported = ({ listing }: typeof games[number]) => Boolean(listing.supportedUntil && listing.supportedUntil < today);
		const orderedGames = [...games.filter((game) => !unsupported(game)), ...games.filter(unsupported)];
		return (
			<ul className={styles.gameList}>
				{orderedGames.map(({ listing, section }) => {
					const version = t("publisherVersion", { version: listing.publisherVersion });
					const courseName = section.courseList.map((course) => course.name).join(" / ") || t("courseUnavailable");
					const title = groupByCourse ? listing.gameTitle : [section.institution.name, courseName, section.name, listing.gameTitle, version].join(" · ");
					return (
						<li key={`${section.id}-${listing.id}`}>
							<Link className={styles.gameListLink} href={`/instructor/sections/${section.id}/games/${listing.id}${groupByCourse ? "?view=course" : ""}`}>
								<span>
									<strong>{title}{listing.isPreviousRevision && ` · ${t("previousListingTerms")}`}<GameVersionSupportBadge supportedUntil={listing.supportedUntil} today={today}/></strong>
									{groupByCourse && <span>{section.name} · {version}</span>}
								</span>
								<ArrowUpRight aria-hidden="true"/>
							</Link>
						</li>
					);
				})}
			</ul>
		);
	}

	return (
		<main className={styles.page}>
			<header className={styles.pageHeader}>
				<div>
					<h1>{t("games")}</h1>
					<p className={styles.description}>{t("gamesDescription")}</p>
				</div>
				<div className={styles.pageActions}>
					<LmsExportSelect/>
				</div>
			</header>

			{gameList.length ? (
				<>
					<div className={styles.viewToolbar}>
						<div className={styles.viewChoices} role="group" aria-label={t("gameListView")}>
							<Link aria-current={!groupByCourse ? "page" : undefined} href="/instructor" scroll={false}>{t("flatList")}</Link>
							<Link aria-current={groupByCourse ? "page" : undefined} href="/instructor?view=course" scroll={false}>{t("groupByCourse")}</Link>
						</div>
						<p className={styles.count}>{t("gameCount", { count: gameList.length })}</p>
					</div>
					{groupByCourse
						? [...courseGroups].map(([key, group]) => (
							<section className={styles.courseGroup} key={key}>
								<h2>{group.heading}</h2>
								{renderGames(group.games)}
							</section>
						))
						: renderGames(gameList)}
				</>
			) : (
				<div className={styles.emptyState}>
					<h2>{t("noGames")}</h2>
					<p>{t("noGamesDescription")}</p>
				</div>
			)}
		</main>
	);
}
