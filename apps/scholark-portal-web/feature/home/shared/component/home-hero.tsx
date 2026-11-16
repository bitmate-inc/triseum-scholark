import { Badge } from "@repo/ui/badge";
import { buttonVariants } from "@repo/ui/button";
import {
	ArrowRight,
	GraduationCap,
	Play
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type { Game } from "../../../catalog/shared/model/game";

export function HomeHero({ featuredGame }: { featuredGame?: Game }) {
	const t = useTranslations("home");

	return (
		<section className={styles.hero}>
			{featuredGame?.cover ? (
				<Image className={styles.heroImage} src={featuredGame.cover.src} alt="" fill priority sizes="100vw"/>
			) : null}
			<div className={styles.heroWash}/>
			<div className={styles.heroContent}>
				<Badge className={styles.heroBadge}>
					<GraduationCap data-icon="inline-start"/> {t("defaultBadge")}
				</Badge>
				<p className={styles.heroEyebrow}>{t("defaultEyebrow")}</p>
				<h1>ScholArk</h1>
				<p className={styles.heroCopy}>{t("defaultCopy")}</p>
				<div className={styles.heroActions}>
					<Link className={buttonVariants({ size: "lg", variant: "secondary" })} href="/institution">
						{t("browseCatalog")} <ArrowRight data-icon="inline-end"/>
					</Link>
					<Link className={styles.heroLink} href="/catalog">
						<Play data-icon="inline-start"/> {t("exploreSubjects")}
					</Link>
				</div>
			</div>
		</section>
	);
}