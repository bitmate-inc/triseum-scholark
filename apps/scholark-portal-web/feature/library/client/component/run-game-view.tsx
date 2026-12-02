"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link } from "../../../../i18n/navigation";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import { useGetUserLibraryQuery, useLaunchGameMutation } from "../api/library-api";

export function RunGameView({ id }: { id: string }) {
	const t = useTranslations("library");
	const { data, error, isLoading, refetch } = useGetUserLibraryQuery();
	const item = data?.itemList.find((libraryItem) => libraryItem.id === id);
	const [createLaunchTicket, launch] = useLaunchGameMutation();
	const requestedLicenseId = useRef<string | null>(null);
	const launchData = launch.originalArgs === id ? launch.data : undefined;
	const launchError = launch.originalArgs === id ? launch.error : undefined;

	useEffect(() => {
		if (item?.status !== "active") {
			requestedLicenseId.current = null;
			return;
		}
		if (requestedLicenseId.current !== id) {
			requestedLicenseId.current = id;
			void createLaunchTicket(id);
		}
	}, [createLaunchTicket, id, item?.status]);

	if (isLoading) {
		return <main className={styles.page}><RefreshCw className="animate-spin" aria-hidden="true"/><p>{t("preparingGame")}</p></main>;
	}
	if (error || !item || item.status !== "active" || launchError) {
		const heading = error ? t("unavailable") : item?.status === "expired" ? t("accessExpired") : item?.status === "scheduled" ? t("accessScheduled") : launchError ? t("launchFailed") : t("gameUnavailable");
		const description = error ? t("loadFailed") : item?.status === "expired" ? t("accessExpiredDescription") : item?.status === "scheduled" ? t("accessScheduledDescription") : launchError ? t("launchFailedDescription") : t("gameUnavailableDescription");
		return (
			<main className={styles.page}>
				<AlertCircle aria-hidden="true"/>
				<h1>{heading}</h1>
				<p className={styles.detail} role="alert">{description}</p>
				<div className={styles.actions}>
					{error ? <Button onClick={() => void refetch()} type="button"><RefreshCw data-icon="inline-start"/>{t("tryAgain")}</Button> : null}
					{!error && launchError ? <Button onClick={() => void createLaunchTicket(id)} type="button"><RefreshCw data-icon="inline-start"/>{t("tryAgain")}</Button> : null}
					<Link className={buttonVariants({ variant: "outline" })} href={item?.section ? "/student" : "/library"}>{item?.section ? t("returnToStudentPortal") : t("returnToLibrary")}</Link>
				</div>
			</main>
		);
	}

	return (
		<main className={styles.page}>
			<p className={styles.kicker}>{t("launchingGame", { gameTitle: item.game.title })}</p>
			<h1>{launchData ? t("gameAuthorized") : t("preparingGame")}</h1>
			<p className={styles.detail}>{t("continueToVersion", { version: item.gameVersion.publisherVersion })}<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/></p>
			{launchData ? (
				<>
					<p className={styles.detail}>{t("launchLinkValidity", { seconds: launchData.validForSeconds })}</p>
					<form action={launchData.launchUrl} method="post">
						<input name="launchTicket" type="hidden" value={launchData.launchTicket}/>
						<Button type="submit">{t("launchGame")}</Button>
					</form>
				</>
			) : (
				<div aria-busy={launch.isLoading}>
					<p className={styles.detail} role="status">
						<RefreshCw className="animate-spin" aria-hidden="true"/> {t("loadingLaunchLink")}
					</p>
					<Button disabled type="button">{t("launchGame")}</Button>
				</div>
			)}
		</main>
	);
}
