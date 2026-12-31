"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import {
	useEffect,
	useRef,
	useState
} from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link } from "../../../../i18n/navigation";
import { GameVersionSupportBadge } from "../../../catalog/client/component/game-version-support-badge";
import {
	type Agreement,
	useAcceptGameAgreementMutation,
	useGetLicensedGameDocumentsQuery
} from "../../../game-documents/client/game-documents-api";
import { ResourceList } from "../../../game-documents/client/resource-list";
import { useGetUserLibraryItemQuery, useLaunchGameMutation } from "../api/library-api";

function pendingAgreement(error: unknown): Agreement | undefined {
	if (!error || typeof error !== "object" || !("data" in error)) return;
	const data = error.data as { code?: string; agreement?: Agreement } | undefined;
	return data?.code === "agreement_required" ? data.agreement : undefined;
}

export function RunGameView({ id }: { id: string }) {
	const t = useTranslations("library");
	const documentsText = useTranslations("gameDocuments");
	const { data, error, isLoading, refetch } = useGetUserLibraryItemQuery(id);
	const item = data?.itemList.find((libraryItem) => libraryItem.id === id && libraryItem.section);
	const [createLaunchTicket, launch] = useLaunchGameMutation();
	const documents = useGetLicensedGameDocumentsQuery(id, { skip: item?.status !== "active" });
	const [acceptAgreement, acceptance] = useAcceptGameAgreementMutation();
	const [agreementError, setAgreementError] = useState(false);
	const requestedLicenseId = useRef<string | null>(null);
	const launchData = launch.originalArgs === id ? launch.data : undefined;
	const launchError = launch.originalArgs === id ? launch.error : undefined;

	useEffect(() => {
		if (item?.status !== "active" || !item.gameVersion.runUrl) {
			requestedLicenseId.current = null;
			return;
		}
		if (requestedLicenseId.current !== id) {
			requestedLicenseId.current = id;
			void createLaunchTicket(id);
		}
	}, [createLaunchTicket, id, item?.status, item?.gameVersion.runUrl]);

	const agreement = pendingAgreement(launchError);
	const libraryAgreement = documents.currentData?.agreement;
	if (agreement && item?.status === "active") {
		return (
			<main className={styles.page}>
				<h1>{agreement.title}</h1>
				<p>{documentsText("reviewAgreement", { version: agreement.version })}</p>
				<a href={agreement.documentUrl} rel="noreferrer" target="_blank">{documentsText("readAgreement")}</a>
				{agreementError && <p role="alert">{documentsText("acceptanceFailed")}</p>}
				<div className={styles.actions}>
					<Button disabled={acceptance.isLoading} onClick={async () => {
						setAgreementError(false);
						try {
							await acceptAgreement({ licenseId: id, revisionId: agreement.id }).unwrap();
							void documents.refetch();
							void createLaunchTicket(id);
						} catch {
							setAgreementError(true);
							void createLaunchTicket(id);
						}
					}} type="button">{documentsText("acceptAgreement")}</Button>
					<Link className={buttonVariants({ variant: "outline" })} href="/student">{t("returnToStudentPortal")}</Link>
				</div>
				<ResourceList resources={documents.currentData?.resources}/>
			</main>
		);
	}

	if (isLoading) {
		return <main className={styles.page}><RefreshCw className="animate-spin" aria-hidden="true"/><p>{t("preparingGame")}</p></main>;
	}
	if (error || !item || item.status !== "active" || !item.gameVersion.runUrl || launchError) {
		const heading = error ? t("unavailable") : item?.status === "expired" ? t("accessExpired") : item?.status === "scheduled" ? t("accessScheduled") : launchError ? t("launchFailed") : t("gameUnavailable");
		const description = error ? t("loadFailed") : item?.status === "expired" ? t("accessExpiredDescription") : item?.status === "scheduled" ? t("accessScheduledDescription") : launchError ? t("launchFailedDescription") : t("gameUnavailableDescription");
		return (
			<main className={styles.page}>
				<AlertCircle aria-hidden="true"/>
				<h1>{heading}</h1>
				<p className={styles.detail} role="alert">{item?.status === "active" && !item.gameVersion.runUrl ? t("missingPlayUrl") : description}</p>
				<ResourceList resources={documents.currentData?.resources}/>
				<div className={styles.actions}>
					{error ? <Button onClick={() => void refetch()} type="button"><RefreshCw data-icon="inline-start"/>{t("tryAgain")}</Button> : null}
					{!error && launchError ? <Button onClick={() => void createLaunchTicket(id)} type="button"><RefreshCw data-icon="inline-start"/>{t("tryAgain")}</Button> : null}
					<Link className={buttonVariants({ variant: "outline" })} href="/student">{t("returnToStudentPortal")}</Link>
				</div>
			</main>
		);
	}

	return (
		<main className={styles.page}>
			<p className={styles.kicker}>{t("launchingGame", { gameTitle: item.game.title })}</p>
			<h1>{launchData ? t("gameAuthorized") : t("preparingGame")}</h1>
			<p className={styles.detail}>{t("continueToVersion", { version: item.gameVersion.publisherVersion })}<GameVersionSupportBadge supportedUntil={item.gameVersion.supportedUntil}/></p>
			<ResourceList resources={documents.currentData?.resources}/>
			<p className={styles.note}>{t("launchInstructions")}</p>
			<Link className={buttonVariants({ variant: "outline" })} href="/student">{t("returnToStudentPortal")}</Link>
			{libraryAgreement && <a href={libraryAgreement.documentUrl} rel="noreferrer" target="_blank">{documentsText("readAgreement")}</a>}
			{launchData?.launchMode === "direct" ? (
				<a className={buttonVariants()} href={launchData.launchUrl} rel="noreferrer" target="_blank">{t("launchGame")}</a>
			) : launchData ? (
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
