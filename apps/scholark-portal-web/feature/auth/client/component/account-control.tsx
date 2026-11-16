"use client";

import { Button, buttonVariants } from "@repo/ui/button";
import {
	BarChart3,
	BookOpen,
	CreditCard,
	GraduationCap,
	Library,
	LogOut,
	UserRound
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
	getPathname,
	Link,
	usePathname
} from "../../../../i18n/navigation";
import { useAuthGetSessionQuery, useAuthLogoutMutation } from "../../../api/client/api/generated-api";

export function AccountControl() {
	const locale = useLocale();
	const pathname = usePathname();
	const t = useTranslations("account");
	const user = useAuthGetSessionQuery();
	const [logout, logoutResult] = useAuthLogoutMutation();
	const roles = user.data?.roles ?? [];
	const isRoute = (route: string) => pathname === route || pathname.startsWith(`${route}/`);

	async function signOut() {
		const response = await logout();
		if ("data" in response) window.location.assign(getPathname({ locale, href: "/" }));
	}

	if (user.isLoading || user.isUninitialized) return null;
	if (user.isError && (!("status" in user.error) || user.error.status !== 401)) return null;

	if (!user.data || (user.isError && "status" in user.error && user.error.status === 401)) {
		return (
			<Link className={buttonVariants({ variant: "outline", size: "sm" })} href="/auth/login">
				<UserRound data-icon="inline-start"/>
				{t("signIn")}
			</Link>
		);
	}

	return (
		<>
			{roles.includes("student") ? (
				<Link aria-current={isRoute("/student") ? "page" : undefined} className={buttonVariants({ variant: "ghost", size: "sm" })} href="/student">
					<BookOpen data-icon="inline-start"/>{t("studentPortal")}
				</Link>
			) : null}
			<Link aria-current={pathname === "/library" ? "page" : undefined} className={buttonVariants({ variant: "ghost", size: "sm" })} href="/library">
				<Library data-icon="inline-start"/>{t("library")}
			</Link>
			{roles.includes("instructor") ? (
				<Link aria-current={isRoute("/instructor") ? "page" : undefined} className={buttonVariants({ variant: "ghost", size: "sm" })} href="/instructor">
					<GraduationCap data-icon="inline-start"/>
					{t("instructorPortal")}
				</Link>
			) : null}
			{roles.includes("publisher_member") ? (
				<Link aria-current={isRoute("/publisher") ? "page" : undefined} className={buttonVariants({ variant: "ghost", size: "sm" })} href="/publisher">
					<BarChart3 data-icon="inline-start"/>
					{t("publisherPortal")}
				</Link>
			) : null}
			<Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/billing">
				<CreditCard data-icon="inline-start"/>
				{t("billing")}
			</Link>
			<Link className={buttonVariants({ variant: "outline", size: "sm" })} href="/profile">
				<UserRound data-icon="inline-start"/>
				{t("profile")}
			</Link>
			<Button aria-label={t("signOut")} disabled={logoutResult.isLoading} onClick={signOut} size="icon" variant="ghost">
				<LogOut/>
			</Button>
		</>
	);
}