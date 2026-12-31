"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import {
	CheckCircle2,
	Library,
	Play,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link } from "../../../../i18n/navigation";
import type { AppDispatch } from "../../../api/client/store/store";
import { refreshUserAccess } from "../../../auth/client/lib/refresh-user-access";
import type { SectionGameListing } from "../../../catalog/shared/model/education";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import { useGetCheckoutStatusQuery } from "../api/acquisition-api";

export function SectionGameListingAcquisitionSuccess({ sectionGameListing }: { sectionGameListing: SectionGameListing }) {
	const t = useTranslations("acquisition");
	const format = useFormatter();
	const checkoutSessionId = useSearchParams().get("checkout_session_id") ?? "";
	const dispatch = useDispatch<AppDispatch>();
	const refreshedCheckout = useRef<string | null>(null);
	const status = useGetCheckoutStatusQuery(checkoutSessionId, {
		skip: !checkoutSessionId,
	});
	const checkoutStatus = status.data?.status;
	const { refetch } = status;
	const library = useGetUserLibraryQuery(undefined, { skip: checkoutStatus !== "fulfilled" });
	const scheduledLicense = library.data?.itemList.find((item) => item.status === "scheduled" && item.sectionGameListingId === sectionGameListing.id);
	const activeLicense = library.data?.itemList.find((item) => item.status === "active" && item.sectionGameListingId === sectionGameListing.id);

	useEffect(() => {
		if (!checkoutSessionId || checkoutStatus !== "pending" || status.isError) {
			return;
		}

		const poll = window.setInterval(() => void refetch(), 2000);
		return () => window.clearInterval(poll);
	}, [checkoutSessionId, checkoutStatus, refetch, status.isError]);

	useEffect(() => {
		if (checkoutSessionId && checkoutStatus === "fulfilled" && refreshedCheckout.current !== checkoutSessionId) {
			refreshedCheckout.current = checkoutSessionId;
			refreshUserAccess(dispatch);
		}
	}, [checkoutSessionId, checkoutStatus, dispatch]);

	if (!checkoutSessionId) {
		return <main className={styles.page}><p className={styles.kicker}>{t("invalidCheckout")}</p><h1>{t("paymentNotFound")}</h1><p className={styles.detail}>{t("returnToSectionRetry")}</p><Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link></main>;
	}
	if (!status.isError && (checkoutStatus === "pending" || !checkoutStatus)) {
		return <main className={styles.page}><p className={styles.kicker}>{t("paymentProcessing")}</p><h1>{t("confirmingPayment")}</h1><p className={styles.detail}>{t("sectionPaymentPending")}</p><Link className={buttonVariants({ variant: "outline" })} href="/billing">{t("goToBilling")}</Link></main>;
	}
	if (!status.isError && checkoutStatus === "reconciliation_required") {
		return <main className={styles.page}>
			<p className={styles.kicker}>{t("acquisitionIncomplete")}</p>
			<h1>{t("paymentReview")}</h1>
			<p className={styles.detail}>{t("checkBillingBeforeRetry")}</p>
			<Link className={buttonVariants({ variant: "outline" })} href="/billing">{t("goToBilling")}</Link>
		</main>;
	}
	if (status.data?.status === "failed" || status.isError) {
		return <main className={styles.page}><p className={styles.kicker}>{t("acquisitionIncomplete")}</p><h1>{t(status.isError ? "statusLookupFailed" : "paymentFailed")}</h1><p className={styles.detail}>{t("checkBillingBeforeRetry")}</p><div className={styles.actions}><Button type="button" disabled={status.isFetching} onClick={() => void refetch()}>{t("checkPayment")}</Button><Link className={buttonVariants({ variant: "outline" })} href="/billing">{t("goToBilling")}</Link><Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link></div></main>;
	}

	return (
		<main className={styles.page}>
			<CheckCircle2 className={styles.successIcon} aria-hidden="true"/>
			<p className={styles.kicker}>{t("sectionAcquisitionComplete")}</p>
			<h1>{t("gameNowInStudentPortal", { gameTitle: sectionGameListing.game.title })}</h1>
			<p className={styles.detail}>{t("sectionLicenseLinked", { sectionName: sectionGameListing.section.name })}</p>
			{scheduledLicense && <p>{t("scheduledDate", { date: format.dateTime(new Date(scheduledLicense.startAt), { dateStyle: "medium", timeStyle: "short" }) })}</p>}
			<div className={styles.actions}>
				{activeLicense && !activeLicense.gameVersion.runUrl && <p>{t("missingPlayUrl")}</p>}
				{activeLicense?.gameVersion.runUrl && <Link className={buttonVariants({ size: "lg" })} href={`/library/${activeLicense.id}/run`}><Play data-icon="inline-start"/>{t("runGame")}</Link>}
				<Link className={buttonVariants({ size: "lg", variant: activeLicense?.gameVersion.runUrl ? "outline" : "default" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
				<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
			</div>
		</main>
	);
}
