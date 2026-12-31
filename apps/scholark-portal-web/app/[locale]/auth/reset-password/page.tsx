import { getTranslations } from "next-intl/server";

import { ResetPasswordForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; backTo?: string }> }) {
	const t = await getTranslations("accountPages");
	const { token, backTo: returnPath } = await searchParams;
	const backTo = getSafeSectionReturnPath(returnPath);
	return <AccountPage kicker={t("resetPassword.kicker")} title={t("resetPassword.title")} description={t("resetPassword.description")}><ResetPasswordForm backTo={backTo} token={token}/></AccountPage>;
}