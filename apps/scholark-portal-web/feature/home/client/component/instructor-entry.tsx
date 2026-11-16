"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import { useAuthGetSessionQuery } from "../../../api/client/api/generated-api";

export function InstructorEntry() {
	const t = useTranslations("home");
	const { data: session } = useAuthGetSessionQuery();
	const href = session ? "/instructor" : "/auth/login?backTo=%2Finstructor";

	return <Link className={styles.textLink} href={href}>{t("educatorAction")} <ArrowRight aria-hidden="true"/></Link>;
}