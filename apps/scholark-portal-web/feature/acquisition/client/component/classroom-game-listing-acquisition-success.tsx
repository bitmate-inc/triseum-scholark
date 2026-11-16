"use client";

import { buttonVariants } from "@repo/ui/button";
import { CheckCircle2, Library } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link } from "../../../../i18n/navigation";
import type { AppDispatch } from "../../../api/client/store/store";
import { refreshUserAccess } from "../../../auth/client/lib/refresh-user-access";
import type { ClassroomGameListing } from "../../../catalog/shared/model/education";
import { useGetCheckoutStatusQuery } from "../api/acquisition-api";

export function ClassroomGameListingAcquisitionSuccess({ classroomGameListing }: { classroomGameListing: ClassroomGameListing }) {
	const t = useTranslations("acquisition");
	const checkoutSessionId = useSearchParams().get("checkout_session_id") ?? "";
	const dispatch = useDispatch<AppDispatch>();
	const refreshedCheckout = useRef<string | null>(null);
	const status = useGetCheckoutStatusQuery(checkoutSessionId, {
		skip: !checkoutSessionId,
	});
	const checkoutStatus = status.data?.status;
	const { refetch } = status;

	useEffect(() => {
		if (!checkoutSessionId || checkoutStatus !== "pending") {
			return;
		}

		const timeout = window.setTimeout(() => void refetch(), 1500);
		return () => window.clearTimeout(timeout);
	}, [checkoutSessionId, checkoutStatus, refetch]);

	useEffect(() => {
		if (checkoutSessionId && checkoutStatus === "fulfilled" && refreshedCheckout.current !== checkoutSessionId) {
			refreshedCheckout.current = checkoutSessionId;
			refreshUserAccess(dispatch);
		}
	}, [checkoutSessionId, checkoutStatus, dispatch]);

	if (!checkoutSessionId) {
		return <main className={styles.page}><p className={styles.kicker}>{t("invalidCheckout")}</p><h1>{t("paymentNotFound")}</h1><p className={styles.detail}>{t("returnToClassroomRetry")}</p><Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("returnToClassroom")}</Link></main>;
	}
	if (status.data?.status === "pending" || status.isLoading || !status.data && !status.isError) {
		return <main className={styles.page}><p className={styles.kicker}>{t("paymentProcessing")}</p><h1>{t("confirmingPayment")}</h1><p className={styles.detail}>{t("classroomPaymentPending")}</p><Link className={buttonVariants({ variant: "outline" })} href="/billing">{t("goToBilling")}</Link></main>;
	}
	if (status.data?.status === "failed" || status.isError) {
		return <main className={styles.page}><p className={styles.kicker}>{t("acquisitionIncomplete")}</p><h1>{t("paymentCouldNotConfirm")}</h1><p className={styles.detail}>{t("checkBillingBeforeRetry")}</p><div className={styles.actions}><Link className={buttonVariants()} href="/billing">{t("goToBilling")}</Link><Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("returnToClassroom")}</Link></div></main>;
	}

	return (
		<main className={styles.page}>
			<CheckCircle2 className={styles.successIcon} aria-hidden="true"/>
			<p className={styles.kicker}>{t("classroomAcquisitionComplete")}</p>
			<h1>{t("gameNowInStudentPortal", { gameTitle: classroomGameListing.game.title })}</h1>
			<p className={styles.detail}>{t("classroomLicenseLinked", { classroomName: classroomGameListing.classroom.name })}</p>
			<div className={styles.actions}>
				<Link className={buttonVariants({ size: "lg" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
				<Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("returnToClassroom")}</Link>
			</div>
		</main>
	);
}