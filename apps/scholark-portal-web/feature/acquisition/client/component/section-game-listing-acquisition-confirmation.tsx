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
import { useEffect, useSyncExternalStore } from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link, useRouter } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import type { SectionGameListing } from "../../../catalog/shared/model/education";
import { formatListingLanguage, formatListingPrice } from "../../../catalog/shared/model/game";
import { Requirements } from "../../../education/shared/requirements";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import { useAcquireSectionGameListingMutation, useGetPreviousInviteQuery } from "../api/acquisition-api";
import { SectionGameListingCodeRedemption } from "./section-game-listing-code-redemption";

function subscribeToInviteFragment(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}

export function SectionGameListingAcquisitionConfirmation({ sectionGameListing: currentListing, initialCode, listingLinkId }: { sectionGameListing?: SectionGameListing; initialCode?: string; listingLinkId: string }) {
	const locale = useLocale();
	const format = useFormatter();
	const now = useNow();
	const t = useTranslations("acquisition");
	const libraryText = useTranslations("library");
	const catalog = useTranslations("catalog");
	const router = useRouter();
	const returnPath = `/section/listing/${listingLinkId}/acquire${initialCode ? `?code=${encodeURIComponent(initialCode)}` : ""}`;
	const storageKey = `section-invite:${listingLinkId}`;
	const inviteCode = useSyncExternalStore(subscribeToInviteFragment, () => {
		const fragment = new URLSearchParams(window.location.hash.slice(1)).get("code");
		if (fragment && /^[0-9a-f-]{24,27}$/i.test(fragment)) return fragment;
		try { return sessionStorage.getItem(storageKey) ?? ""; } catch { return ""; }
	}, () => undefined);
	const session = useAuthGetSessionQuery();
	const code = initialCode || inviteCode || "";
	const previousInvite = useGetPreviousInviteQuery({ sectionGameListingId: listingLinkId, code }, { skip: !code || !session.data });
	const sectionGameListing = previousInvite.currentData?.sectionGameListing ?? currentListing;
	const supportEnded = Boolean(sectionGameListing?.supportedUntil && sectionGameListing.supportedUntil < now.toISOString().slice(0, 10));
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const [acquire, acquisition] = useAcquireSectionGameListingMutation();
	const previousLicense = library.data?.itemList.find((item) => item.status === "expired" && item.sectionGameListingId === sectionGameListing?.id);
	const activeLicense = library.data?.itemList.find(
		(item) => item.isActive && item.sectionGameListingId === sectionGameListing?.id,
	);
	const scheduledLicense = library.data?.itemList.find(
		(item) => item.status === "scheduled" && item.sectionGameListingId === sectionGameListing?.id,
	);
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);

	useEffect(() => {
		if ((!supportEnded || code) && (currentListing || code) && inviteCode !== undefined && !session.isLoading && !sessionUnavailable && (!session.data || session.isError)) {
			if (inviteCode) {
				try { sessionStorage.setItem(storageKey, inviteCode); } catch { /* Reopen the email after sign-in if storage is unavailable. */ }
			}
			router.replace(`/auth/login?backTo=${encodeURIComponent(returnPath)}`);
		}
	}, [returnPath, router, session.data, session.isError, session.isLoading, sessionUnavailable, supportEnded, code, currentListing, inviteCode, storageKey]);

	async function confirm() {
		if (!sectionGameListing || activeLicense || scheduledLicense || acquisition.isLoading) {
			return;
		}

		const response = await acquire(sectionGameListing.id);
		if ("data" in response && response.data) {
			window.location.assign(response.data.checkoutUrl);
		}
	}

	if (inviteCode === undefined || previousInvite.isFetching) {
		return <main className={styles.page}><p>{t("checkingAccount")}</p></main>;
	}

	if (!sectionGameListing && (!code || session.data)) {
		return <main className={styles.page}><h1>{t("sectionAcquireError")}</h1><p>{t("checkoutUnavailable")}</p></main>;
	}

	if (supportEnded && sectionGameListing) {
		return <main className={styles.page}>
			<h1>{sectionGameListing.game.title}</h1>
			<p>{catalog("gameVersionSupportEnded")}</p>
			<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
		</main>;
	}

	if (sessionUnavailable) {
		return <main className={styles.page}><h1>{t("sectionAcquireError")}</h1><p className={styles.detail}>{t("accountCheckFailed")}</p><Button onClick={() => void session.refetch()} type="button">{t("tryAgain")}</Button></main>;
	}

	if (!sectionGameListing || session.isLoading || !session.data || library.isLoading) {
		return <main className={styles.page}><p>{t("checkingAccount")}</p></main>;
	}

	if (activeLicense || scheduledLicense) {
		return (
			<main className={styles.page}>
				<p className={styles.kicker}>{sectionGameListing.game.title} · {sectionGameListing.section.name}</p>
				<h1>{t("sectionGameAlreadyAcquired")}</h1>
				<p className={styles.detail}>{activeLicense ? t("sectionLicenseActive") : t("scheduledDate", { date: format.dateTime(new Date(scheduledLicense!.startAt), { dateStyle: "medium", timeStyle: "short" }) })}</p>
				<div className={styles.actions}>
					{activeLicense && !activeLicense.gameVersion.runUrl && <p>{t("missingPlayUrl")}</p>}
					{activeLicense?.gameVersion.runUrl ? <Link className={buttonVariants({ size: "lg" })} href={`/library/${activeLicense.id}/run`}><MonitorPlay data-icon="inline-start"/>{t("runGame")}</Link> : null}
					<Link className={buttonVariants({ variant: "outline" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
					<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link>
				</div>
			</main>
		);
	}

	const summary = <section className={`${styles.summary} ${styles.sectionSummary}`}>
		{sectionGameListing.game.cover ? <div className={styles.cover}><Image alt="" fill sizes="180px" src={sectionGameListing.game.cover.src}/></div> : null}
		<div>
			<p>{sectionGameListing.section.institution.name}</p>
			<h2>{sectionGameListing.section.name}</h2>
			<p>{[...sectionGameListing.section.courseNameList, ...sectionGameListing.section.instructorNameList, formatListingLanguage(sectionGameListing.language, locale)].join(" · ")}</p>
			<Requirements rule={sectionGameListing.requirements} detailed/>
		</div>
		<p className={styles.summaryDescription}>{sectionGameListing.game.summary}</p>
	</section>;
	const dates = <>
		{sectionGameListing.licenseEndAt
			? <div><dt>{t("accessEnds")}</dt><dd>{format.dateTime(new Date(sectionGameListing.licenseEndAt), { dateStyle: "medium", timeStyle: "short" })}</dd></div>
			: sectionGameListing.licenseDurationDays != null && <div><dt>{t("accessDuration")}</dt><dd>{t("accessDays", { days: sectionGameListing.licenseDurationDays })}</dd></div>}
		{sectionGameListing.requirements && <div><dt>{libraryText("gradeCutoff")}</dt><dd>{format.dateTime(new Date(sectionGameListing.endAt), { dateStyle: "medium", timeStyle: "short" })}</dd></div>}
	</>;

	if (!library.error && sectionGameListing.designatedPayor === "institution") {
		return <main className={styles.page}>
			<h1>{t("getAccess", { game: sectionGameListing.game.title })}</h1>
			{summary}
			<dl className={styles.checkoutFacts}>{dates}</dl>
			<p className={styles.detail}>{t("classInstructions")}</p>
			{previousLicense && <p className={styles.note}>{t("repeatPurchase")}</p>}
			{inviteCode !== undefined && <SectionGameListingCodeRedemption key={code} sectionGameListingId={listingLinkId} initialCode={code} onRedeemed={() => {
				try { sessionStorage.removeItem(storageKey); } catch { /* Storage is unavailable. */ }
				window.history.replaceState(window.history.state, "", window.location.pathname);
			}}/>}
			<div className={styles.actions}><Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("returnToSection")}</Link></div>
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
			<h1>{t("getAccess", { game: sectionGameListing.game.title })}</h1>
			{summary}
			<dl className={styles.checkoutFacts}>
				<div><dt>{t("currentPrice")}</dt><dd>{price}</dd></div>
				{dates}
			</dl>
			<p className={styles.detail}>{t(fixedAccessEnded ? "sectionAccessEnded" : "sectionStripeDetail")}</p>
			<p className={styles.note}>{t("checkoutPriceNote")}</p>
			{previousLicense && <p className={styles.note}>{t("repeatPurchase")}</p>}
			{acquisition.error ? <Alert variant="destructive"><AlertTitle>{t("sectionAcquireError")}</AlertTitle><AlertDescription>{getApiErrorMessage(acquisition.error, { generic: t("genericApiError"), request: t("requestApiError") })}</AlertDescription></Alert> : null}
			<div className={styles.actions}>
				<Button disabled={acquisition.isLoading || fixedAccessEnded} onClick={confirm} size="lg" type="button">
					{acquisition.isLoading ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : <CheckCircle2 data-icon="inline-start"/>}
					{t("continuePayment", { price })}
				</Button>
				<Link className={buttonVariants({ variant: "outline" })} href={`/section/${sectionGameListing.section.slug}`}>{t("cancel")}</Link>
			</div>
		</main>
	);
}
