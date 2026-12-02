import { getLocale, getTranslations } from "next-intl/server";

import { RegisterForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";
import { redirect } from "../../../../i18n/navigation";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ backTo?: string | string[] }> }) {
	const [locale, t, params] = await Promise.all([getLocale(), getTranslations("accountPages"), searchParams]);
	const backTo = getSafeSectionReturnPath(params.backTo);
	if (!backTo) redirect({ href: "/auth/login", locale });

	return <AccountPage kicker={t("register.kicker")} title={t("register.title")} description={t("register.description")}><RegisterForm backTo={backTo}/></AccountPage>;
}