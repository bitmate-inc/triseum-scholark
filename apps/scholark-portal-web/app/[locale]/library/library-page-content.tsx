import { useTranslations } from "next-intl";

import styles from "../../../asset/style/library.module.css";
import { LibraryView } from "../../../feature/library/client/component/library-view";
import { ProtectedLibrary } from "../../../feature/library/client/component/protected-library";

type LibraryMode = "section" | "standalone";

export function LibraryPageContent({ mode }: { mode: LibraryMode }) {
	const t = useTranslations("libraryPage");
	const isSection = mode === "section";
	const title = isSection ? t("sectionTitle") : t("standaloneTitle");
	const description = isSection ? t("sectionDescription") : t("standaloneDescription");

	return (
		<main className={styles.page}>
			<header className={styles.pageHeader}>
				<p className={styles.kicker}>{isSection ? t("studentKicker") : t("kicker")}</p>
				<h1>{title}</h1>
				<p>{description}</p>
			</header>
			<ProtectedLibrary><LibraryView mode={mode}/></ProtectedLibrary>
		</main>
	);
}