import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";

import { getPathname } from "../../../i18n/navigation";

export default async function LibraryPage() {
	const locale = await getLocale();
	redirect(getPathname({ locale, href: "/student" }));
}
