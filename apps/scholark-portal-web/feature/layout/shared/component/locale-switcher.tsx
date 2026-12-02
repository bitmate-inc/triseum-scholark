"use client";

import {
	Check,
	ChevronDown,
	Languages
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link, usePathname } from "../../../../i18n/navigation";

export function LocaleSwitcher({ inMenu = false }: { inMenu?: boolean }) {
	const locale = useLocale();
	const pathname = usePathname();
	const t = useTranslations("navigation");
	const menuRef = useRef<HTMLDetailsElement>(null);
	const className = inMenu ? `${styles.languageMenu} ${styles.languageMenuInMenu}` : styles.languageMenu;

	useEffect(() => {
		function closeOnOutsideClick(event: PointerEvent) {
			if (event.target instanceof Node && menuRef.current && !menuRef.current.contains(event.target)) {
				menuRef.current.open = false;
			}
		}

		function closeOnEscape(event: KeyboardEvent) {
			if (event.key !== "Escape" || !menuRef.current?.open) return;
			menuRef.current.open = false;
			menuRef.current.querySelector("summary")?.focus();
		}

		document.addEventListener("pointerdown", closeOnOutsideClick);
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("pointerdown", closeOnOutsideClick);
			document.removeEventListener("keydown", closeOnEscape);
		};
	}, []);

	return (
		<details className={className} ref={menuRef}>
			<summary aria-label={t("language")}>
				<Languages aria-hidden="true"/>
				<span>{t("language")}</span>
				<ChevronDown aria-hidden="true"/>
			</summary>
			<div aria-label={t("languageOptions")} className={styles.languageMenuPanel} role="group">
				<Link aria-current={locale === "en" ? "page" : undefined} href={pathname} locale="en" onClick={() => { if (menuRef.current) menuRef.current.open = false; }}>
					<span>{t("english")}</span>{locale === "en" ? <Check aria-hidden="true"/> : null}
				</Link>
				<Link aria-current={locale === "es" ? "page" : undefined} href={pathname} locale="es" onClick={() => { if (menuRef.current) menuRef.current.open = false; }}>
					<span>{t("spanish")}</span>{locale === "es" ? <Check aria-hidden="true"/> : null}
				</Link>
			</div>
		</details>
	);
}