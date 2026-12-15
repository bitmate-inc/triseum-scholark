"use client";

import { Button } from "@repo/ui/button";
import {
	useFormatter,
	useLocale,
	useTranslations
} from "next-intl";
import { useState } from "react";

import styles from "../../../../asset/style/instructor.module.css";
import { getPathname } from "../../../../i18n/navigation";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import { useCreateSectionInviteMutation } from "../api/section-invite-api";

export function SectionInvite({ sectionId, listingId, onCreated }: { sectionId: string; listingId: string; onCreated?: () => void }) {
	const t = useTranslations("sectionInvite");
	const locale = useLocale();
	const format = useFormatter();
	const [createInvite, request] = useCreateSectionInviteMutation();
	const [link, setLink] = useState<{ url: string; expiresAt: string }>();
	const [copyStatus, setCopyStatus] = useState<"copied" | "failed">();

	async function generate() {
		setCopyStatus(undefined);
		try {
			const invite = await createInvite({ sectionId, listingId }).unwrap();
			const pathname = getPathname({ locale, href: `/section/listing/${listingId}/acquire` });
			const url = new URL(pathname, window.location.origin);
			url.searchParams.set("code", invite.code);
			setLink({ url: url.href, expiresAt: invite.expiresAt });
			onCreated?.();
		} catch {
			// The mutation exposes the request error in the panel.
		}
	}

	async function copy() {
		if (!link) return;
		try {
			await navigator.clipboard.writeText(link.url);
			setCopyStatus("copied");
		} catch {
			setCopyStatus("failed");
		}
	}

	return (
		<div className={styles.sectionInvite}>
			<Button size="sm" disabled={request.isLoading} onClick={generate} type="button" variant="outline">{t(request.isLoading ? "creating" : "create")}</Button>
			{request.error && <p role="alert">{getApiErrorMessage(request.error, { generic: t("error"), request: t("error") })}</p>}
			{link && <div className={styles.sectionInviteResult}>
				<div className={styles.accessFormRow}>
					<label>{t("link")}<input readOnly onFocus={(event) => event.target.select()} value={link.url}/></label>
					<Button size="sm" onClick={copy} type="button" variant="outline">{t("copy")}</Button>
				</div>
				<p className={styles.accessHint}>{t("expires", { date: format.dateTime(new Date(link.expiresAt), { dateStyle: "medium", timeStyle: "short" }) })}</p>
				{copyStatus && <p role="status">{t(copyStatus === "copied" ? "copied" : "copyError")}</p>}
			</div>}
		</div>
	);
}
