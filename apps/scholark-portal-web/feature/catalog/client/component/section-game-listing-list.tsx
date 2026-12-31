"use client";

import { Badge } from "@repo/ui/badge";
import { Button, buttonVariants } from "@repo/ui/button";
import {
	CheckCircle2,
	Clock3,
	KeyRound,
	MonitorPlay,
} from "lucide-react";
import Image from "next/image";
import {
	useLocale,
	useNow,
	useTranslations
} from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery, useSectionGameListingGetSectionGameListingListQuery } from "../../../api/client/api/generated-api";
import { Requirements } from "../../../education/shared/requirements";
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

export function SectionGameListingList({ sectionId }: { sectionId: string }) {
	const locale = useLocale();
	const t = useTranslations("library");
	const acquisition = useTranslations("acquisition");
	const academic = useTranslations("academicPages");
	const catalog = useTranslations("catalog");
	const today = useNow({ updateInterval: 60_000 }).toISOString().slice(0, 10);
	const listings = useSectionGameListingGetSectionGameListingListQuery({ sectionId }, { refetchOnMountOrArgChange: true });
	const sectionGameListingList = listings.currentData?.sectionGameListingList ?? [];
	const session = useAuthGetSessionQuery();
	const library = useGetUserLibraryQuery(undefined, { skip: !session.data });
	const sessionUnavailable = session.isError && (!("status" in session.error) || session.error.status !== 401);
	const licenseStateReady = !session.isLoading && !sessionUnavailable && (!session.data || (!library.isLoading && !library.error));

	return (
		<div className={styles.sectionGameList}>
			{listings.isFetching && <p role="status">{t("loadingLibrary")}</p>}
			{listings.isError && <p role="alert">{t("loadFailed")} <Button variant="outline" type="button" onClick={() => void listings.refetch()}>{t("tryAgain")}</Button></p>}
			{listings.isSuccess && !listings.isFetching && !sectionGameListingList.length && <div className={styles.emptyState}><h3>{academic("noGamesAssigned")}</h3><p>{academic("noGamesAssignedDescription")}</p></div>}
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
				const unsupported = !!sectionGameListing.supportedUntil && sectionGameListing.supportedUntil < today;
				const { cover, description, summary, title } = sectionGameListing.game;
				return (
					<article className={styles.sectionGameItem} key={sectionGameListing.id}>
						<div className={styles.sectionGameMain}>
							<div className={styles.sectionGameHeading}>
								{cover && <Image className={styles.assignmentCover} src={cover.src} alt="" width={90} height={72}/>}
								<div><h3>{title}</h3>
									{(summary || description) && <p className={styles.sectionGameDescription}>{summary || description}</p>}
								</div>
							</div>
							<div className={styles.sectionGameTags}>
								{getGameTagList(sectionGameListing.game).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
							</div>
							<Requirements rule={sectionGameListing.requirements}/>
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
							{licenseStateReady && activeLicense ? <Badge><CheckCircle2 data-icon="inline-start"/>{t("sectionAcquired")}</Badge> : licenseStateReady && scheduledLicense ? <Badge variant="outline">{t("scheduled")}</Badge> : licenseStateReady && licenseList.length ? <Badge variant="outline">{t("sectionExpired")}</Badge> : null}
							{unsupported && <Badge variant="outline">{catalog("gameVersionSupportEnded")}</Badge>}
							{!unsupported && licenseStateReady && activeLicense && !activeLicense.gameVersion.runUrl && <p>{t("missingPlayUrl")}</p>}
							{!unsupported && licenseStateReady && activeLicense?.gameVersion.runUrl ? (
								<Link className={buttonVariants({ size: "sm" })} href={`/library/${activeLicense.id}/run`}>
									<MonitorPlay data-icon="inline-start"/>{t("runGame")}
								</Link>
							) : null}
							{licenseStateReady && scheduledLicense && !activeLicense ? <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/student">{t("viewStudentPortal")}</Link> : null}
							{!unsupported && !activeLicense && !scheduledLicense && licenseStateReady && <Link className={buttonVariants({ size: "sm" })} href={`/section/listing/${sectionGameListing.id}/acquire`}>
								{institutionFunded ? <KeyRound data-icon="inline-start"/> : <MonitorPlay data-icon="inline-start"/>}
								{t(institutionFunded ? "redeemCode" : "acquire")}
							</Link>}
						</div>
					</article>
				);
			})}
		</div>
	);
}
