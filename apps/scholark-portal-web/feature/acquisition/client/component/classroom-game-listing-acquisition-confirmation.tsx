"use client";

import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@repo/ui/alert";
import { Button, buttonVariants } from "@repo/ui/button";
import {
	CheckCircle2,
	Library,
	LoaderCircle,
	MonitorPlay,
} from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link, useRouter } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import type { ClassroomGameListing } from "../../../catalog/shared/model/education";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import { useAcquireClassroomGameListingMutation } from "../api/acquisition-api";

export function ClassroomGameListingAcquisitionConfirmation({ classroomGameListing }: { classroomGameListing: ClassroomGameListing }) {
	const locale = useLocale();
	const t = useTranslations("acquisition");
	const router = useRouter();
	const returnPath = `/classroom-game-listing/${classroomGameListing.id}/acquire`;
	const session = useAuthGetSessionQuery();
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const [acquire, acquisition] = useAcquireClassroomGameListingMutation();
	const activeLicense = library.data?.itemList.find(
		(item) => item.isActive && item.classroomGameListingId === classroomGameListing.id,
	);
	const scheduledLicense = library.data?.itemList.find(
		(item) => item.status === "scheduled" && item.classroomGameListingId === classroomGameListing.id,
	);
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);

	useEffect(() => {
		if (!session.isLoading && !sessionUnavailable && (!session.data || session.isError)) {
			router.replace(`/auth/login?backTo=${encodeURIComponent(returnPath)}`);
		}
	}, [returnPath, router, session.data, session.isError, session.isLoading, sessionUnavailable]);

	async function confirm() {
		if (activeLicense || scheduledLicense) {
			return;
		}

		const response = await acquire(classroomGameListing.id);
		if ("data" in response && response.data) {
			window.location.assign(response.data.checkoutUrl);
		}
	}

	if (sessionUnavailable) {
		return <main className={styles.page}><h1>{t("classroomAcquireError")}</h1><p className={styles.detail}>{t("accountCheckFailed")}</p><Button onClick={() => void session.refetch()} type="button">{t("tryAgain")}</Button></main>;
	}

	if (session.isLoading || !session.data || library.isLoading) {
		return <main className={styles.page}><p>{t("checkingAccount")}</p></main>;
	}

	if (activeLicense || scheduledLicense) {
		return (
			<main className={styles.page}>
				<p className={styles.kicker}>{t("alreadyAcquired")}</p>
				<h1>{t("classroomGameAlreadyAcquired")}</h1>
				<p className={styles.detail}>{activeLicense ? t("classroomLicenseActive") : t("classroomLicenseScheduled")}</p>
				<div className={styles.actions}>
					{activeLicense ? <Link className={buttonVariants({ size: "lg" })} href={`/library/${activeLicense.id}/run`}><MonitorPlay data-icon="inline-start"/>{t("runGame")}</Link> : null}
					<Link className={buttonVariants({ variant: "outline" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
					<Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("returnToClassroom")}</Link>
				</div>
			</main>
		);
	}

	if (library.error || classroomGameListing.designatedPayor !== "student" || !classroomGameListing.price) {
		return (
			<main className={styles.page}>
				<h1>{t("classroomAcquireError")}</h1>
				<p className={styles.detail}>{library.error ? t("libraryCheckFailed") : t("checkoutUnavailable")}</p>
				<div className={styles.actions}>
					{library.error ? <Button onClick={() => void library.refetch()} type="button">{t("tryAgain")}</Button> : null}
					<Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("returnToClassroom")}</Link>
				</div>
			</main>
		);
	}

	const price = formatListingPrice(classroomGameListing.price, locale);

	return (
		<main className={styles.page}>
			<p className={styles.kicker}>{t("forCreditAcquisition")}</p>
			<h1>{t("addClassroomGame")}</h1>
			<section className={`${styles.summary} ${styles.classroomSummary}`}>
				{classroomGameListing.game.cover ? <div className={styles.cover}><Image alt="" fill sizes="180px" src={classroomGameListing.game.cover.src}/></div> : null}
				<div><p className={styles.kicker}>{classroomGameListing.classroom.name}</p><h2>{classroomGameListing.game.title}</h2></div>
				<p className={styles.summaryDescription}>{classroomGameListing.game.summary}</p>
			</section>
			<dl className={styles.checkoutFacts}>
				<div><dt>{t("currentPrice")}</dt><dd>{price}</dd></div>
				<div><dt>{t("accessDuration")}</dt><dd>{t("accessDays", { days: classroomGameListing.licenseDurationDays })}</dd></div>
			</dl>
			<p className={styles.detail}>{t("classroomStripeDetail")}</p>
			<p className={styles.note}>{t("checkoutPriceNote")}</p>
			{acquisition.error ? <Alert variant="destructive"><AlertTitle>{t("classroomAcquireError")}</AlertTitle><AlertDescription>{getApiErrorMessage(acquisition.error, { generic: t("genericApiError"), request: t("requestApiError") })}</AlertDescription></Alert> : null}
			<div className={styles.actions}>
				<Button disabled={acquisition.isLoading} onClick={confirm} size="lg" type="button">
					{acquisition.isLoading ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : <CheckCircle2 data-icon="inline-start"/>}
					{t("confirmAcquisition")}
				</Button>
				<Link className={buttonVariants({ variant: "outline" })} href={`/classroom/${classroomGameListing.classroom.slug}`}>{t("cancel")}</Link>
			</div>
		</main>
	);
}