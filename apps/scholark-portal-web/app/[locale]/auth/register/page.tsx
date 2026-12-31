import { getTranslations } from "next-intl/server";

import { RegisterForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ backTo?: string | string[] }> }) {
	const [t, params] = await Promise.all([ getTranslations("accountPages"), searchParams]);
	const backTo = getSafeSectionReturnPath(params.backTo);

	return <AccountPage kicker={t("register.kicker")} title={t("register.title")} description={t("register.description")}><RegisterForm backTo={backTo}/></AccountPage>;
}