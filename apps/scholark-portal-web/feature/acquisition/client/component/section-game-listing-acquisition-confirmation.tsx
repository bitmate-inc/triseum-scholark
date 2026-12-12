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
import {
	useFormatter,
	useLocale,
	useNow,
	useTranslations
} from "next-intl";
import { useEffect } from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link, useRouter } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import type { SectionGameListing } from "../../../catalog/shared/model/education";
import { formatListingPrice } from "../../../catalog/shared/model/game";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import { useAcquireSectionGameListingMutation } from "../api/acquisition-api";
import { SectionGameListingCodeRedemption } from "./section-game-listing-code-redemption";

export function SectionGameListingAcquisitionConfirmation({ sectionGameListing, initialCode }: { sectionGameListing: SectionGameListing; initialCode?: string }) {
	const locale = useLocale();
	const format = useFormatter();
	const now = useNow();
	const t = useTranslations("acquisition");
	const catalog = useTranslations("catalog");
	const router = useRouter();
	const supportEnded = Boolean(sectionGameListing.supportedUntil && sectionGameListing.supportedUntil < now.toISOString().slice(0, 10));
	const returnPath = `/section/listing/${sectionGameListing.id}/acquire${initialCode ? `?code=${encodeURIComponent(initialCode)}` : ""}`;
	const session = useAuthGetSessionQuery();
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const [acquire, acquisition] = useAcquireSectionGameListingMutation();
	const activeLicense = library.data?.itemList.find(
		(item) => item.isActive && item.sectionGameListingId === sectionGameListing.id,
	);
	const scheduledLicense = library.data?.itemList.find(
		(item) => item.status === "scheduled" && item.sectionGameListingId === sectionGameListing.id,
	);
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);

	useEffect(() => {
		if (!supportEnded && !session.isLoading && !sessionUnavailable && (!session.data || session.isError)) {
			router.replace(`/auth/login?backTo=${encodeURIComponent(returnPath)}`);
		}
	}, [returnPath, router, session.data, session.isError, session.isLoading, sessionUnavailable, supportEnded]);

	async function confirm() {
		if (activeLicense || scheduledLicense) {
			return;
		}

		const response = await acquire(sectionGameListing.id);
		if ("data" in response && response.data) {
			window.location.assign(response.data.checkoutUrl);
		}
	}

	if (supportEnded) {
		return <main className={styles.page}>
			<h1>{sectionGameListing.game.title}</h1>
			<p>{catalog("gameVersionSupportEnded")}</p>
			<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
		</main>;
	}

	if (sessionUnavailable) {
		return <main className={styles.page}><h1>{t("sectionAcquireError")}</h1><p className={styles.detail}>{t("accountCheckFailed")}</p><Button onClick={() => void session.refetch()} type="button">{t("tryAgain")}</Button></main>;
	}

	if (session.isLoading || !session.data || library.isLoading) {
		return <main className={styles.page}><p>{t("checkingAccount")}</p></main>;
	}

	if (activeLicense || scheduledLicense) {
		return (
			<main className={styles.page}>
				<p className={styles.kicker}>{t("alreadyAcquired")}</p>
				<h1>{t("sectionGameAlreadyAcquired")}</h1>
				<p className={styles.detail}>{activeLicense ? t("sectionLicenseActive") : t("sectionLicenseScheduled")}</p>
				<div className={styles.actions}>
					{activeLicense ? <Link className={buttonVariants({ size: "lg" })} href={`/library/${activeLicense.id}/run`}><MonitorPlay data-icon="inline-start"/>{t("runGame")}</Link> : null}
					<Link className={buttonVariants({ variant: "outline" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
					<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
				</div>
			</main>
		);
	}

	if (!library.error && sectionGameListing.designatedPayor === "institution") {
		return <main className={styles.page}>
			<p className={styles.kicker}>{sectionGameListing.section.name}</p>
			<h1>{sectionGameListing.game.title}</h1>
			<SectionGameListingCodeRedemption sectionGameListingId={sectionGameListing.id} initialCode={initialCode}/>
		</main>;
	}

	if (library.error || sectionGameListing.designatedPayor !== "student" || !sectionGameListing.price) {
		return (
			<main className={styles.page}>
				<h1>{t("sectionAcquireError")}</h1>
				<p className={styles.detail}>{library.error ? t("libraryCheckFailed") : t("checkoutUnavailable")}</p>
				<div className={styles.actions}>
					{library.error ? <Button onClick={() => void library.refetch()} type="button">{t("tryAgain")}</Button> : null}
					<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
				</div>
			</main>
		);
	}

	const price = formatListingPrice(sectionGameListing.price, locale);
	const fixedAccessEnded = !!sectionGameListing.licenseEndAt && Date.parse(sectionGameListing.licenseEndAt) <= now.getTime();

	return (
		<main className={styles.page}>
			<p className={styles.kicker}>{t("forCreditAcquisition")}</p>
			<h1>{t("addSectionGame")}</h1>
			<section className={`${styles.summary} ${styles.sectionSummary}`}>
				{sectionGameListing.game.cover ? <div className={styles.cover}><Image alt="" fill sizes="180px" src={sectionGameListing.game.cover.src}/></div> : null}
				<div><p className={styles.kicker}>{sectionGameListing.section.name}</p><h2>{sectionGameListing.game.title}</h2></div>
				<p className={styles.summaryDescription}>{sectionGameListing.game.summary}</p>
			</section>
			<dl className={styles.checkoutFacts}>
				<div><dt>{t("currentPrice")}</dt><dd>{price}</dd></div>
				{sectionGameListing.licenseEndAt
					? <div><dt>{t("accessEnds")}</dt><dd>{format.dateTime(new Date(sectionGameListing.licenseEndAt), { dateStyle: "medium", timeStyle: "short" })}</dd></div>
					: sectionGameListing.licenseDurationDays != null && <div><dt>{t("accessDuration")}</dt><dd>{t("accessDays", { days: sectionGameListing.licenseDurationDays })}</dd></div>}
			</dl>
			<p className={styles.detail}>{t(fixedAccessEnded ? "sectionAccessEnded" : "sectionStripeDetail")}</p>
			<p className={styles.note}>{t("checkoutPriceNote")}</p>
			{acquisition.error ? <Alert variant="destructive"><AlertTitle>{t("sectionAcquireError")}</AlertTitle><AlertDescription>{getApiErrorMessage(acquisition.error, { generic: t("genericApiError"), request: t("requestApiError") })}</AlertDescription></Alert> : null}
			<div className={styles.actions}>
				<Button disabled={acquisition.isLoading || fixedAccessEnded} onClick={confirm} size="lg" type="button">
					{acquisition.isLoading ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : <CheckCircle2 data-icon="inline-start"/>}
					{t("confirmAcquisition")}
				</Button>
				<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("cancel")}</Link>
			</div>
		</main>
	);
}