import { getTranslations } from "next-intl/server";

import { ForgotPasswordForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ backTo?: string }> }) {
	const t = await getTranslations("accountPages");
	const backTo = getSafeSectionReturnPath((await searchParams).backTo);
	return <AccountPage kicker={t("forgotPassword.kicker")} title={t("forgotPassword.title")} description={t("forgotPassword.description")}><ForgotPasswordForm backTo={backTo}/></AccountPage>;
}