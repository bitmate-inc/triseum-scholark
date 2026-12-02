"use client";

import { type ReactNode, useEffect } from "react";

import { usePathname, useRouter } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { getPreferredPortal } from "../lib/portal-preference";

function isAuthRoute(pathname: string): boolean {
	return pathname === "/auth" || pathname.startsWith("/auth/");
}

export function PortalAccessGate({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const router = useRouter();
	const session = useAuthGetSessionQuery();
	const isHome = pathname === "/";
	const isAuth = isAuthRoute(pathname);
	const isUnauthorizedInstructor = (pathname === "/instructor" || pathname.startsWith("/instructor/")) && !session.data?.roles.includes("instructor");
	const isUnauthorizedPublisher = (pathname === "/publisher" || pathname.startsWith("/publisher/")) && !session.data?.roles.includes("publisher_member");

	useEffect(() => {
		if (session.isLoading || session.isUninitialized) return;

		if (isHome) {
			if (session.data) router.replace(getPreferredPortal(session.data.roles));
			return;
		}

		if (isAuth) return;

		if (!session.data) {
			router.replace(`/auth/login?backTo=${encodeURIComponent(pathname)}`);
			return;
		}

		if (isUnauthorizedInstructor || isUnauthorizedPublisher) {
			router.replace("/student");
		}
	}, [isAuth, isHome, isUnauthorizedInstructor, isUnauthorizedPublisher, pathname, router, session.data, session.isLoading, session.isUninitialized]);

	if (isHome && (session.isLoading || session.isUninitialized || session.data)) return null;
	if (isHome || isAuth) return children;
	if (!session.data || isUnauthorizedInstructor || isUnauthorizedPublisher) return null;

	return children;
}