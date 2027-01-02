import { useTranslations } from "next-intl";

import styles from "../../../asset/style/instructor.module.css";
import portal from "../../../asset/style/portal.module.css";

export function InstructorLoading() {
	const t = useTranslations("instructor");
	return <main className={portal.page}>
		<div className={styles.placeholder} role="status">
			<span>{t("loadingSection")}</span>
			<div/><div/>
		</div>
	</main>;
}
