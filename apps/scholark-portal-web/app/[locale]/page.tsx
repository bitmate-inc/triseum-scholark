import { getTranslations } from "next-intl/server";

import { LoginForm } from "../../feature/auth/client/component/account-forms";
import { AccountPage } from "../../feature/auth/shared/component/account-page";

export default async function Home() {
	const t = await getTranslations("accountPages");

	return (
		<AccountPage kicker={t("login.kicker")} title={t("login.title")} description={t("login.description")}>
			<LoginForm/>
		</AccountPage>
	);
}
