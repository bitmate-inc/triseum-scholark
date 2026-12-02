import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { AccountControl } from "../../../auth/client/component/account-control";
import { PortalContextNavigation } from "../../../layout/client/component/portal-context-navigation";

export function SiteHeader() {
	return (
		<header className={styles.siteHeader}>
			<div className={styles.siteHeaderPrimary}>
				<Link className={styles.brand} href="/" aria-label="ScholArk">
					<span className={styles.brandMark} aria-hidden="true">
						S
					</span>
					<span>ScholArk</span>
				</Link>
				<PortalContextNavigation/>
				<AccountControl/>
			</div>
		</header>
	);
}