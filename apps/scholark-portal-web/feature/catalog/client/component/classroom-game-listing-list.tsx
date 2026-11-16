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
import { ClassroomGameListingCodeRedemption } from "../../../acquisition/client/component/classroom-game-listing-code-redemption";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";
import type { ClassroomGameListing } from "../../shared/model/education";
import {
	formatCourseType,
	formatEstimatedLength,
	formatListingLanguage,
	getGameTagList
} from "../../shared/model/game";

function formatDateTime(value: string, locale: string): string {
	return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function formatPrice(price: ClassroomGameListing["price"] | undefined, locale: string): string | undefined {
	if (!price) return undefined;

	return new Intl.NumberFormat(locale, { currency: price.currency, style: "currency" }).format(price.minorUnitAmount / 100);
}

export function ClassroomGameListingList({ classroomGameListingList }: { classroomGameListingList: ClassroomGameListing[] }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const [redeemingClassroomGameListingId, setRedeemingClassroomGameListingId] = useState<string>();
	const session = useAuthGetSessionQuery();
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);
	const licenseStateReady = !session.isLoading && !sessionUnavailable && (!session.data || (!library.isLoading && !library.error));

	return (
		<div className={styles.classroomGameList}>
			{sessionUnavailable || (session.data && library.error) ? (
				<div className={styles.accessError} role="alert">
					<p>{sessionUnavailable ? t("accountLoadFailed") : t("loadFailed")}</p>
					<Button onClick={() => void (sessionUnavailable ? session.refetch() : library.refetch())} size="sm" type="button" variant="outline">{t("tryAgain")}</Button>
				</div>
			) : null}
			{classroomGameListingList.map((classroomGameListing) => {
				const licenseList = (library.data?.itemList ?? []).filter(
					(item) => item.classroomGameListingId === classroomGameListing.id,
				);
				const activeLicense = licenseList.find((item) => item.isActive);
				const scheduledLicense = licenseList.find((item) => item.status === "scheduled");
				const institutionFunded = classroomGameListing.designatedPayor === "institution";
				return (
					<article className={styles.classroomGameItem} key={classroomGameListing.id}>
						<div className={styles.classroomGameMain}>
							<div className={styles.classroomGameHeading}>
								<div>
									<p className={styles.eyebrow}>{getGameTagList(classroomGameListing.game).join(" · ")}</p>
									<h3>{classroomGameListing.game.title}</h3>
								</div>
							</div>
							<p className={styles.classroomGameDescription}>{classroomGameListing.game.description ?? classroomGameListing.game.summary}</p>
							<div className={styles.classroomGameTags}>
								{getGameTagList(classroomGameListing.game).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
							</div>
							<div className={styles.classroomGameFacts}>
								<span><Clock3 aria-hidden="true"/>{formatEstimatedLength(classroomGameListing.game, locale) ?? t("lengthVaries")}</span>
								<span>{formatListingLanguage(classroomGameListing.language, locale)} · {formatCourseType(classroomGameListing.courseType)}</span>
								<span>{institutionFunded ? t("institutionFunded") : t("studentPaid")}{!institutionFunded && formatPrice(classroomGameListing.price, locale) ? ` · ${formatPrice(classroomGameListing.price, locale)}` : ""}</span>
								<span>{t("validRange", { start: formatDateTime(classroomGameListing.startAt, locale), end: formatDateTime(classroomGameListing.endAt, locale) })}</span>
							</div>
						</div>
						<div className={styles.classroomGameAction}>
							{session.data && redeemingClassroomGameListingId === classroomGameListing.id ? <ClassroomGameListingCodeRedemption classroomGameListingId={classroomGameListing.id} onCancel={() => setRedeemingClassroomGameListingId(undefined)}/> : null}
							{licenseStateReady && activeLicense ? <Badge><CheckCircle2 data-icon="inline-start"/>{t("classroomAcquired")}</Badge> : licenseStateReady && scheduledLicense ? <Badge variant="outline">{t("scheduled")}</Badge> : licenseStateReady && licenseList.length ? <Badge variant="outline">{t("classroomExpired")}</Badge> : null}
							{licenseStateReady && activeLicense ? (
								<Link className={buttonVariants({ size: "sm" })} href={`/library/${activeLicense.id}/run`}>
									<MonitorPlay data-icon="inline-start"/>{t("runGame")}
								</Link>
							) : null}
							{licenseStateReady && scheduledLicense && !activeLicense ? <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/student">{t("viewStudentPortal")}</Link> : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && institutionFunded && !session.data ? (
								<Link className={buttonVariants({ size: "sm", variant: "outline" })} href={`/auth/login?backTo=${encodeURIComponent(`/classroom/${classroomGameListing.classroom.slug}`)}`}>
									<LogIn data-icon="inline-start"/>{t("signInToRedeemCode")}
								</Link>
							) : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && institutionFunded && session.data ? (
								<Button onClick={() => setRedeemingClassroomGameListingId(classroomGameListing.id)} size="sm" type="button" variant="outline">
									<KeyRound data-icon="inline-start"/>{t("redeemCode")}
								</Button>
							) : null}
							{!activeLicense && !scheduledLicense && licenseStateReady && !institutionFunded ? (
								<Link className={buttonVariants({ size: "sm" })} href={`/classroom-game-listing/${classroomGameListing.id}/acquire`}>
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