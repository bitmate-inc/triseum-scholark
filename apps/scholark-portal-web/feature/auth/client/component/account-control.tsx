"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import {
	BarChart3,
	BookOpen,
	ChevronDown,
	CreditCard,
	GraduationCap,
	KeyRound,
	LogOut,
	UserRound
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
	useEffect,
	useRef,
	useState
} from "react";

import styles from "../../../../asset/style/site.module.css";
import {
	getPathname,
	Link,
	usePathname
} from "../../../../i18n/navigation";
import { useAuthGetSessionQuery, useAuthLogoutMutation } from "../../../api/client/api/generated-api";
import {
	getPortalForPath,
	getPreferredPortal,
	isAllowedPortal,
	type PortalPath,
	rememberPortal
} from "../../../layout/client/lib/portal-preference";
import { LocaleSwitcher } from "../../../layout/shared/component/locale-switcher";

export function AccountControl() {
	const locale = useLocale();
	const pathname = usePathname();
	const t = useTranslations("account");
	const navigation = useTranslations("navigation");
	const user = useAuthGetSessionQuery();
	const [logout, logoutResult] = useAuthLogoutMutation();
	const portalMenuRef = useRef<HTMLDetailsElement>(null);
	const accountMenuRef = useRef<HTMLDetailsElement>(null);
	const [lastPortal, setLastPortal] = useState<PortalPath>("/student");
	const roles = user.data?.roles ?? [];
	const routePortal = getPortalForPath(pathname);
	const currentPortal = routePortal ?? lastPortal;
	const isAuthPage = pathname === "/" || pathname.startsWith("/auth/");
	const accountName = user.data?.firstName?.trim() || t("profile");
	const accountInitial = user.data?.firstName?.trim().charAt(0).toLocaleUpperCase(locale);

	useEffect(() => {
		if (routePortal && user.data && isAllowedPortal(routePortal, user.data.roles)) {
			rememberPortal(user.data.id, routePortal);
			setLastPortal(routePortal);
		} else if (user.data) {
			setLastPortal(getPreferredPortal(user.data));
		}
	}, [routePortal, user.data]);

	useEffect(() => {
		function closeOnOutsideClick(event: PointerEvent) {
			if (!(event.target instanceof Node)) return;
			if (portalMenuRef.current && !portalMenuRef.current.contains(event.target)) portalMenuRef.current.open = false;
			if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) accountMenuRef.current.open = false;
		}

		function closeOnEscape(event: KeyboardEvent) {
			if (event.key !== "Escape") return;
			for (const menu of [portalMenuRef.current, accountMenuRef.current]) {
				if (!menu?.open) continue;
				menu.open = false;
				menu.querySelector("summary")?.focus();
			}
		}

		document.addEventListener("pointerdown", closeOnOutsideClick);
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("pointerdown", closeOnOutsideClick);
			document.removeEventListener("keydown", closeOnEscape);
		};
	}, []);

	async function signOut() {
		const response = await logout();
		if ("data" in response) window.location.assign(getPathname({ locale, href: "/" }));
	}

	function selectPortal(portal: PortalPath) {
		if (user.data) rememberPortal(user.data.id, portal);
		setLastPortal(portal);
		if (portalMenuRef.current) portalMenuRef.current.open = false;
	}

	return (
		<div className={styles.headerControlArea}>
			<div className={styles.headerPrimaryRow}>
				<div className={styles.headerUtilities}>
					{!user.data ? <LocaleSwitcher/> : null}
					{!user.data && !user.isLoading && !user.isUninitialized && !isAuthPage ? <Link className={buttonVariants({ variant: "outline", size: "sm" })} href="/auth/login"><UserRound data-icon="inline-start"/>{t("signIn")}</Link> : null}
					{user.data && (roles.includes("instructor") || roles.includes("publisher_member")) ? <details className={styles.portalSwitcher} onClick={() => {
						if (accountMenuRef.current) accountMenuRef.current.open = false;
					}} ref={portalMenuRef}>
						<summary aria-label={t("switchPortal")}>
							<span className={styles.portalCurrentIcon}>
								{currentPortal === "/student" ? <BookOpen aria-hidden="true"/> : null}
								{currentPortal === "/instructor" ? <GraduationCap aria-hidden="true"/> : null}
								{currentPortal === "/publisher" ? <BarChart3 aria-hidden="true"/> : null}
							</span>
							<span className={styles.portalCurrentLabel}>{currentPortal === "/student" ? t("studentRole") : currentPortal === "/instructor" ? t("instructorRole") : t("publisherRole")}</span>
							<ChevronDown aria-hidden="true"/>
						</summary>
						<nav aria-label={navigation("portalNavigation")} className={styles.portalMenuPanel} onClick={(event) => {
							if (event.target instanceof Element && event.target.closest("a") && portalMenuRef.current) portalMenuRef.current.open = false;
						}}>
							<p className={styles.menuHeading}>{t("switchPortal")}</p>
							<Link aria-current={currentPortal === "/student" ? "page" : undefined} href="/student" onClick={() => selectPortal("/student")}>
								<BookOpen aria-hidden="true"/><span>{t("studentPortal")}</span>
							</Link>
							{roles.includes("instructor") ? <Link aria-current={currentPortal === "/instructor" ? "page" : undefined} href="/instructor" onClick={() => selectPortal("/instructor")}>
								<GraduationCap aria-hidden="true"/><span>{t("instructorPortal")}</span>
							</Link> : null}
							{roles.includes("publisher_member") ? <Link aria-current={currentPortal === "/publisher" ? "page" : undefined} href="/publisher" onClick={() => selectPortal("/publisher")}>
								<BarChart3 aria-hidden="true"/><span>{t("publisherPortal")}</span>
							</Link> : null}
						</nav>
					</details> : null}
					{user.data ? <details className={styles.accountMenu} onClick={() => {
						if (portalMenuRef.current) portalMenuRef.current.open = false;
					}} ref={accountMenuRef}>
						<summary aria-label={t("profile")} title={t("profile")}>
							<span aria-hidden="true" className={styles.accountAvatar}>{accountInitial || <UserRound/>}</span>
							<span className={styles.accountMenuName}>{accountName}</span>
							<ChevronDown aria-hidden="true"/>
						</summary>
						<nav aria-label={t("accountNavigation")} className={styles.accountMenuPanel} onClick={(event) => {
							if (event.target instanceof Element && event.target.closest("a, button") && accountMenuRef.current) accountMenuRef.current.open = false;
						}}>
							<p>{user.data.firstName || user.data.email}</p>
							<Link href="/billing"><CreditCard aria-hidden="true"/>{t("billing")}</Link>
							<Link href="/profile"><UserRound aria-hidden="true"/>{t("profile")}</Link>
							<Link href="/profile/password"><KeyRound aria-hidden="true"/>{t("password")}</Link>
							<LocaleSwitcher inMenu/>
							<div className={styles.menuDivider}/>
							<Button className={styles.signOutButton} disabled={logoutResult.isLoading} onClick={signOut} variant="ghost"><LogOut data-icon="inline-start"/>{t("signOut")}</Button>
						</nav>
					</details> : null}
				</div>
			</div>
		</div>
	);
}