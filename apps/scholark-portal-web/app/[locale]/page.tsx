import { ArrowRight, GraduationCap } from "lucide-react";
import { getTranslations } from "next-intl/server";

import styles from "../../asset/style/site.module.css";
import { getFeaturedGameListRequest } from "../../feature/catalog/server/request/get-featured-game-list.request";
import { GameCard } from "../../feature/catalog/shared/component/game-card";
import { InstructorEntry } from "../../feature/home/client/component/instructor-entry";
import { HomeHero } from "../../feature/home/shared/component/home-hero";
import { Link } from "../../i18n/navigation";

export default async function Home() {
	const t = await getTranslations("home");
	const { gameList: featuredGameList } = await getFeaturedGameListRequest();

	return (
		<main>
			<HomeHero featuredGame={featuredGameList.find((game) => game.cover)}/>

			<section className={styles.educatorBand}>
				<div className={styles.educatorContent}>
					<div className={styles.educatorIcon}><GraduationCap aria-hidden="true"/></div>
					<div>
						<p className={styles.kicker}>{t("educatorKicker")}</p>
						<h2>{t("educatorHeading")}</h2>
						<p>{t("educatorDescription")}</p>
					</div>
					<InstructorEntry/>
				</div>
			</section>

			{featuredGameList.length ? <section className={styles.featuredSection} id="featured">
				<div className={styles.sectionHeading}>
					<div>
						<p className={styles.kicker}>{t("editorsSelection")}</p>
						<h2>{t("featuredHeading")}</h2>
					</div>
					<Link className={styles.textLink} href="/catalog">
						{t("viewFullCatalog")} <ArrowRight aria-hidden="true"/>
					</Link>
				</div>
				<div className={styles.gameGrid}>
					{featuredGameList.map((game) => <GameCard game={game} key={game.slug}/>)}
				</div>
			</section> : null}
		</main>
	);
}
