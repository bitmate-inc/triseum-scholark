import { getTranslations } from "next-intl/server";

import { VerifyEmailForm } from "../../../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../../../feature/auth/shared/component/account-page";
import { getSafeSectionReturnPath } from "../../../../feature/auth/shared/section-return-path";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ backTo?: string }> }) {
	const t = await getTranslations("accountPages");
	const backTo = getSafeSectionReturnPath((await searchParams).backTo);
	return <AccountPage kicker={t("verifyEmail.kicker")} title={t("verifyEmail.title")} description={t("verifyEmail.description")}><VerifyEmailForm backTo={backTo}/></AccountPage>;
}