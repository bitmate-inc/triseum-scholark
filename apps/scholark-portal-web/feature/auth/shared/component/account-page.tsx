import type { ReactNode } from "react";

import styles from "../../../../asset/style/account.module.css";

interface AccountPageProps {
	children: ReactNode;
	compact?: boolean;
	kicker: string;
	title: string;
	description: string;
}

export function AccountPage({ children, compact, kicker, title, description }: AccountPageProps) {
	return (
		<main className={compact ? styles.compactPage : styles.accountPage}>
			{compact ? <h1 className="sr-only">{title}</h1> : <section className={styles.accountIntro}>
				<p>{kicker}</p>
				<h1>{title}</h1>
				<p>{description}</p>
			</section>}
			<div className={styles.accountPanel}>{children}</div>
		</main>
	);
}