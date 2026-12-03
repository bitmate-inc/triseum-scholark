"use client";

import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link, usePathname } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";
import { getPortalForPath, getPreferredPortal } from "../lib/portal-preference";

export function PortalContextNavigation() {
	const pathname = usePathname();
	const t = useTranslations("account");
	const navigation = useTranslations("navigation");
	const session = useAuthGetSessionQuery();
	const isAuthPage = pathname === "/" || pathname.startsWith("/auth/");
	const portal = session.data
		? getPortalForPath(pathname) ?? getPreferredPortal(session.data.roles)
		: undefined;

	if (!portal || isAuthPage) return null;

	return (
		<nav aria-label={navigation("contextNavigation")} className={styles.contextNav}>
			{portal === "/student" ? <>
				<Link aria-current={(pathname === "/student" || pathname.startsWith("/library/") || pathname.startsWith("/section/") || pathname.startsWith("/section-game-listing/")) ? "page" : undefined} href="/student">{t("myGames")}</Link>
				<Link aria-current={pathname.startsWith("/student/sections") ? "page" : undefined} href="/student/sections">{t("findSection")}</Link>
			</> : null}
			{portal === "/instructor" ? <Link aria-current={pathname.startsWith("/instructor") ? "page" : undefined} href="/instructor">{navigation("instructorGames")}</Link> : null}
			{portal === "/publisher" ? <Link aria-current={pathname === "/publisher" ? "page" : undefined} href="/publisher">{t("overview")}</Link> : null}
			<Link aria-current={pathname === "/support" ? "page" : undefined} href="/support">{navigation("help")}</Link>
		</nav>
	);
}