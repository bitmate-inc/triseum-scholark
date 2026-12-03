"use client";

import { buttonVariants } from "@repo/ui/button";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import styles from "../../../../asset/style/acquisition.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import type { SectionGameListing } from "../../../catalog/shared/model/education";
import { SectionGameListingCodeRedemption } from "./section-game-listing-code-redemption";

function subscribe(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}

export function SectionInviteRedemption({ listing }: { listing: SectionGameListing }) {
	const t = useTranslations("sectionInvite");
	const session = useAuthGetSessionQuery();
	const returnPath = `/section-game-listing/${listing.id}/invite`;
	const storageKey = `section-invite:${listing.id}`;
	const code = useSyncExternalStore(subscribe, () => {
		const fragmentCode = new URLSearchParams(window.location.hash.slice(1)).get("code");
		if (fragmentCode) return fragmentCode;
		try {
			return sessionStorage.getItem(storageKey) ?? "";
		} catch {
			return "";
		}
	}, () => undefined);

	function rememberCode() {
		try {
			if (code) sessionStorage.setItem(storageKey, code);
		} catch {
			// Redeemers can reopen the original invitation after signing in.
		}
	}

	function clearCode() {
		try {
			sessionStorage.removeItem(storageKey);
		} catch {
			// Storage may be blocked by the browser.
		}
		window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
	}

	const isSignedOut = (session.isSuccess && !session.data) || (session.isError && "status" in session.error && session.error.status === 401);

	return (
		<main className={styles.page}>
			<p className={styles.kicker}>{t("heading")}</p>
			<h1>{listing.game.title}</h1>
			<p className={styles.detail}>{listing.section.name} · {listing.section.institution.name}</p>
			{session.data && code !== undefined && <SectionGameListingCodeRedemption key={listing.id} sectionGameListingId={listing.id} initialCode={code} onRedeemed={clearCode}/>}
			{isSignedOut && <Link className={buttonVariants()} href={`/auth/login?backTo=${encodeURIComponent(returnPath)}`} onClick={rememberCode}>{t("signIn")}</Link>}
			{session.isLoading && <p role="status">{t("loading")}</p>}
			{session.isError && !isSignedOut && <p role="alert">{t("sessionError")}</p>}
			<Link className={buttonVariants({ variant: "outline" })} href={`/section/${listing.section.slug}`}>{t("viewSection")}</Link>
		</main>
	);
}
