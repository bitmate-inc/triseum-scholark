"use client";

import { Badge } from "@repo/ui/badge";
import { Button, buttonVariants } from "@repo/ui/button";
import {
	CheckCircle2,
	Clock3,
	KeyRound,
	LogIn,
	MonitorPlay,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { SectionGameListingCodeRedemption } from "../../../acquisition/client/component/section-game-listing-code-redemption";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { PublicGameResources } from "../../../game-documents/client/resource-list";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import type { SectionGameListing } from "../../shared/model/education";
import {
	formatCourseType,
	formatEstimatedLength,
	formatListingLanguage,
	getGameTagList
} from "../../shared/model/game";

function formatDateTime(value: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatPrice(price: SectionGameListing["price"] | undefined, locale: string): string | undefined {
	if (!price) return undefined;

	return new Intl.NumberFormat(locale, { currency: price.currency, style: "currency" }).format(price.minorUnitAmount / 100);
}

export function SectionGameListingList({ sectionGameListingList }: { sectionGameListingList: SectionGameListing[] }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const acquisition = useTranslations("acquisition");
	const [redeemingSectionGameListingId, setRedeemingSectionGameListingId] = useState<string>();
	const session = useAuthGetSessionQuery();
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);
	const licenseStateReady = !session.isLoading && !sessionUnavailable && (!session.data || (!library.isLoading && !library.error));

	return (
		<div className={styles.sectionGameList}>
			{sessionUnavailable || (session.data && library.error) ? (
				<div className={styles.accessError} role="alert">
					<p>{sessionUnavailable ? t("accountLoadFailed") : t("loadFailed")}</p>
					<Button onClick={() => void (sessionUnavailable ? session.refetch() : library.refetch())} size="sm" type="button" variant="outline">{t("tryAgain")}</Button>
				</div>
			) : null}
			{sectionGameListingList.map((sectionGameListing) => {
				const licenseList = (library.data?.itemList ?? []).filter(
					(item) => item.sectionGameListingId === sectionGameListing.id,
				);
				const activeLicense = licenseList.find((item) => item.isActive);
				const scheduledLicense = licenseList.find((item) => item.status === "scheduled");
				const institutionFunded = sectionGameListing.designatedPayor === "institution";
				return (
					<article className={styles.sectionGameItem} key={sectionGameListing.id}>
						<div className={styles.sectionGameMain}>
							<div className={styles.sectionGameHeading}>
								<div>
									<p className={styles.eyebrow}>{getGameTagList(sectionGameListing.game).join(" · ")}</p>
									<h3>{sectionGameListing.game.title}</h3>
								</div>
							</div>
							<p className={styles.sectionGameDescription}>{sectionGameListing.game.description ?? sectionGameListing.game.summary}</p>
							<div className={styles.sectionGameTags}>
								{getGameTagList(sectionGameListing.game).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
							</div>
							<PublicGameResources slug={sectionGameListing.game.slug} versionId={sectionGameListing.gameVersionId}/>
							<div className={styles.sectionGameFacts}>
								<span><Clock3 aria-hidden="true"/>{formatEstimatedLength(sectionGameListing.game, locale) ?? t("lengthVaries")}</span>
								<span>{formatListingLanguage(sectionGameListing.language, locale)} · {formatCourseType(sectionGameListing.courseType)}</span>
								<span>{institutionFunded ? t("institutionFunded") : t("studentPaid")}{!institutionFunded && formatPrice(sectionGameListing.price, locale) ? ` · ${formatPrice(sectionGameListing.price, locale)}` : ""}</span>
								<span>{t("validRange", { start: formatDateTime(sectionGameListing.startAt, locale), end: formatDateTime(sectionGameListing.endAt, locale) })}</span>
								{sectionGameListing.licenseEndAt && <span>{acquisition("accessEnds")} · {formatDateTime(sectionGameListing.licenseEndAt, locale)}</span>}
							</div>
						</div>
						<div className={styles.sectionGameAction}>
							{session.data && redeemingSectionGameListingId === sectionGameListing.id ? <SectionGameListingCodeRedemption sectionGameListingId={sectionGameListing.id} onCancel={() => setRedeemingSectionGameListingId(undefined)}/> : null}
							{licenseStateReady && activeLicense ? <Badge><CheckCircle2 data-icon="inline-start"/>{t("sectionAcquired")}</Badge> : licenseStateReady && scheduledLicense ? <Badge variant="outline">{t("scheduled")}</Badge> : licenseStateReady && licenseList.length ? <Badge variant="outline">{t("sectionExpired")}</Badge> : null}
							{licenseStateReady && activeLicense ? (
								<Link className={buttonVariants({ size: "sm" })} href={`/library/${activeLicense.id}/run`}>
									<MonitorPlay data-icon="inline-start"/>{t("runGame")}
								</Link>
							) : null}
							{licenseStateReady && scheduledLicense && !activeLicense ? <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/student">{t("viewStudentPortal")}</Link> : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && institutionFunded && !session.data ? (
								<Link className={buttonVariants({ size: "sm", variant: "outline" })} href={`/auth/login?backTo=${encodeURIComponent(`/section/${sectionGameListing.section.slug}`)}`}>
									<LogIn data-icon="inline-start"/>{t("signInToRedeemCode")}
								</Link>
							) : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && institutionFunded && session.data ? (
								<Button onClick={() => setRedeemingSectionGameListingId(sectionGameListing.id)} size="sm" type="button" variant="outline">
									<KeyRound data-icon="inline-start"/>{t("redeemCode")}
								</Button>
							) : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && !institutionFunded ? (
								<Link className={buttonVariants({ size: "sm" })} href={`/section/listing/${sectionGameListing.id}/acquire`}>
									<MonitorPlay data-icon="inline-start"/>{t("acquire")}
								</Link>
							) : null}
						</div>
					</article>
				);
			})}
		</div>
	);
}
