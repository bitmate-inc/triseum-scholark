import { useTranslations } from "next-intl";

import { Link } from "../../../../i18n/navigation";

export function SiteFooter() {
	const t = useTranslations("footer");

	return (
		<footer className="site-footer">
			<Link className="footer-brand" href="/">ScholArk</Link>
			<p>{t("tagline")}</p>
			<div>
				<Link href="/catalog">{t("catalog")}</Link>
				<Link href="/institution">{t("classrooms")}</Link>
				<Link href="/support">{t("support")}</Link>
			</div>
		</footer>
	);
}