import { getTranslations } from "next-intl/server";

import { LoginForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeLoginReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ backTo?: string | string[] }> }) {
	const t = await getTranslations("accountPages");
	const { backTo: backToValue } = await searchParams;
	const redirectPath = getSafeLoginReturnPath(backToValue);

	return <AccountPage kicker={t("login.kicker")} title={t("login.title")} description={t("login.description")}><LoginForm backTo={redirectPath}/></AccountPage>;
}