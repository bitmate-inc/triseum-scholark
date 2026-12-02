import { getTranslations } from "next-intl/server";

import { ConfirmEmail } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; backTo?: string | string[] }> }) {
	const t = await getTranslations("accountPages");
	const { token: tokenValue, backTo: backToValue } = await searchParams;
	const token = typeof tokenValue === "string" ? tokenValue : undefined;
	const backTo = getSafeSectionReturnPath(backToValue);
	return <AccountPage kicker={t("confirmEmail.kicker")} title={t("confirmEmail.title")} description={t("confirmEmail.description")}><ConfirmEmail backTo={backTo} token={token}/></AccountPage>;
}