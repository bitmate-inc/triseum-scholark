"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { AccountControl } from "../../../auth/client/component/account-control";
import { LocaleSwitcher } from "./locale-switcher";

export function SiteHeader() {
	const t = useTranslations("navigation");
	const menuRef = useRef<HTMLDetailsElement>(null);

	useEffect(() => {
		function closeOnOutsideClick(event: PointerEvent) {
			if (event.target instanceof Node && menuRef.current && !menuRef.current.contains(event.target)) {
				menuRef.current.open = false;
			}
		}

		document.addEventListener("pointerdown", closeOnOutsideClick);
		return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
	}, []);

	return (
		<header className={styles.siteHeader}>
			<Link className={styles.brand} href="/" aria-label={t("home")}>
				<span className={styles.brandMark} aria-hidden="true">
					S
				</span>
				<span>ScholArk</span>
			</Link>
			<nav className={styles.primaryNav} aria-label={t("primaryNavigation")}>
				<Link href="/institution">{t("institutions")}</Link>
				<Link href="/catalog">{t("catalog")}</Link>
			</nav>
			<div className={styles.headerActions}>
				<LocaleSwitcher/>
				<AccountControl/>
			</div>
			<div className={styles.mobileActions}>
				<details className={styles.mobileMenu} ref={menuRef} onKeyDown={(event) => {
					if (event.key === "Escape" && menuRef.current?.open) {
						menuRef.current.open = false;
						menuRef.current.querySelector("summary")?.focus();
					}
				}}>
					<summary aria-label={t("openMenu")}>
						<Menu aria-hidden="true"/>
					</summary>
					<div className={styles.mobileMenuPanel} onClick={(event) => {
						if (event.target instanceof Element && event.target.closest("a") && menuRef.current) {
							menuRef.current.open = false;
						}
					}}>
						<nav aria-label={t("mobileNavigation")}>
							<Link href="/institution">{t("institutions")}</Link>
							<Link href="/catalog">{t("catalog")}</Link>
						</nav>
						<LocaleSwitcher/>
						<div className={styles.mobileAccount}>
							<AccountControl/>
						</div>
					</div>
				</details>
			</div>
		</header>
	);
}