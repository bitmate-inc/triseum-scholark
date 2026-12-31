"use client";

import { useTranslations } from "next-intl";
import {
	Fragment,
	type ReactNode,
	useEffect
} from "react";

import { usePathname, useRouter } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { isSectionAcquisitionPath } from "../../../auth/shared/section-return-path";
import { getPreferredPortal } from "../lib/portal-preference";

function isAuthRoute(pathname: string): boolean {
	return pathname === "/auth" || pathname.startsWith("/auth/");
}

export function PortalAccessGate({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const router = useRouter();
	const session = useAuthGetSessionQuery();
	const t = useTranslations("navigation");
	const isPending = session.isLoading || session.isUninitialized;
	const isSignedOut = (session.isSuccess && !session.data) || (session.isError && "status" in session.error && session.error.status === 401);
	const ownsSignIn = isSectionAcquisitionPath(pathname) || /^\/section-game-listing\/[^/]+\/invite$/.test(pathname);
	const isHome = pathname === "/";
	const isAuth = isAuthRoute(pathname);
	const isUnauthorizedInstructor = (pathname === "/instructor" || pathname.startsWith("/instructor/")) && !session.data?.roles.includes("instructor");
	const isUnauthorizedPublisher = (pathname === "/publisher" || pathname.startsWith("/publisher/")) && !session.data?.roles.includes("publisher_member");

	useEffect(() => {
		if (isPending || ownsSignIn) return;

		if (isHome) {
			if (session.data) router.replace(getPreferredPortal(session.data));
			return;
		}

		if (isAuth) return;

		if (!session.data) {
			if (isSignedOut) {
				const backTo = pathname + window.location.search;
				router.replace(`/auth/login?backTo=${encodeURIComponent(backTo)}`);
			}
			return;
		}

		if (isUnauthorizedInstructor || isUnauthorizedPublisher) {
			if (session.data) router.replace(getPreferredPortal(session.data));
		}
	}, [isAuth, isHome, isUnauthorizedInstructor, isUnauthorizedPublisher, pathname, router, session.data, isPending, isSignedOut, ownsSignIn]);

	if (isAuth || ownsSignIn) return children;
	if (isPending) return <main className="portal-session-state" role="status">{t("loadingSession")}</main>;
	if (!session.data && session.isError && !isSignedOut) {
		return <main className="portal-session-state"><p role="alert">{t("sessionUnavailable")}</p><button type="button" onClick={() => void session.refetch()}>{t("retrySession")}</button></main>;
	}
	if (isHome && !session.data) return children;
	if (isHome || isSignedOut || isUnauthorizedInstructor || isUnauthorizedPublisher) return <main className="portal-session-state" role="status">{t("openingPage")}</main>;

	return <Fragment key={session.data?.id}>{children}</Fragment>;
}
