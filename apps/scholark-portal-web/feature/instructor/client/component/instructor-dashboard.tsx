"use client";

import {
	AlertCircle,
	ArrowUpRight,
	ChevronDown,
	Download,
	RefreshCw
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { Link } from "../../../../i18n/navigation";
import { type InstructorSectionListItemResponseDto, useInstructorGetSectionListQuery } from "../../../api/client/api/generated-api";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { lmsList } from "./lms-export-select";

type InstructorSectionListItemWithGames = InstructorSectionListItemResponseDto & {
	courseList: Array<{ id: string; name: string }>;
	sectionGameListingList: Array<{ id: string; gameTitle: string; publisherVersion: string; supportedUntil?: string }>;
};

export function InstructorDashboard() {
	const t = useTranslations("instructor");
	const { data, error, isLoading, refetch } = useInstructorGetSectionListQuery();
	const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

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

	return (
		<main className={styles.page}>
			<header className={styles.pageHeader}>
				<div>
					<p className={styles.kicker}>{t("portalLabel")}</p>
					<h1>{t("games")}</h1>
					<p className={styles.description}>{t("gamesDescription")}</p>
				</div>
				<div className={styles.pageActions}>
					<p className={styles.count}>{t("gameCount", { count: gameList.length })}</p>
					<div className={styles.exportControl}>
						<button
							aria-controls="lms-export-options"
							aria-expanded={isExportMenuOpen}
							aria-haspopup="true"
							className={styles.exportButton}
							onClick={() => setIsExportMenuOpen((isOpen) => !isOpen)}
							type="button"
						>
							<Download aria-hidden="true"/>
							{t("exportToLms")}
							<ChevronDown aria-hidden="true"/>
						</button>
						{isExportMenuOpen ? (
							<ul aria-label={t("lmsListLabel")} className={styles.exportMenu} id="lms-export-options">
								{lmsList.map((lms) => (
									<li key={lms}>
										<button onClick={() => setIsExportMenuOpen(false)} type="button">{lms}</button>
									</li>
								))}
							</ul>
						) : null}
					</div>
				</div>
			</header>

			{gameList.length ? (
				<ul className={styles.gameList}>
					{gameList.map(({ listing, section }) => {
						const courseName = section.courseList.map((course) => course.name).join(" / ") || t("courseUnavailable");
						const entryTitle = [
							section.institution.name,
							courseName,
							section.name,
							listing.gameTitle,
							t("publisherVersion", { version: listing.publisherVersion })
						].join(" · ");

						return (
							<li className={styles.instructorGameItem} key={`${section.id}-${listing.id}`}>
								<Link className={styles.gameListLink} href={`/instructor/sections/${section.id}/games/${listing.id}`}>
									<strong>{entryTitle}<GameVersionSupportBadge supportedUntil={listing.supportedUntil}/></strong>
									<ArrowUpRight aria-hidden="true"/>
								</Link>
							</li>
						);
					})}
				</ul>
			) : (
				<div className={styles.emptyState}>
					<h2>{t("noGames")}</h2>
					<p>{t("noGamesDescription")}</p>
				</div>
			)}
		</main>
	);
}
