"use client";

import { Button } from "@repo/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/site.module.css";

export const portalPageSize = 20;

export function PortalPagination({ offset, total, onChange, busy }: {
	offset: number;
	total: number;
	onChange: (offset: number) => void;
	busy: boolean;
}) {
	const t = useTranslations("catalog");
	if (offset === 0 && total <= portalPageSize) return null;
	const pageCount = Math.max(1, Math.ceil(total / portalPageSize));
	const page = Math.floor(offset / portalPageSize) + 1;
	return <div className={styles.academicPagination}>
		<span>{t("pageStatus", { page, total: pageCount })}</span>
		<div className={styles.academicPaginationActions}>
			<Button disabled={busy || offset === 0} onClick={() => onChange(offset - portalPageSize)} size="sm" type="button" variant="outline">
				<ChevronLeft data-icon="inline-start"/>{t("previousPage")}
			</Button>
			<Button disabled={busy || page >= pageCount} onClick={() => onChange(offset + portalPageSize)} size="sm" type="button" variant="outline">
				{t("nextPage")}<ChevronRight data-icon="inline-end"/>
			</Button>
		</div>
	</div>;
}
