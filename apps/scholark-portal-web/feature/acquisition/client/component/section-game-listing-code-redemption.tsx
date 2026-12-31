"use client";

import {
	Alert,
	AlertDescription,
	AlertTitle,
} from "@repo/ui/alert";
import { Button, buttonVariants } from "@repo/ui/button";
import {
	CheckCircle2,
	KeyRound,
	Library,
	LoaderCircle,
	Play,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { useDispatch } from "react-redux";

import styles from "../../../../asset/style/site.module.css";
import { Link } from "../../../../i18n/navigation";
import type { AppDispatch } from "../../../api/client/store/store";
import { getApiErrorMessage } from "../../../auth/client/lib/api-error";
import { refreshUserAccess } from "../../../auth/client/lib/refresh-user-access";
import { useRedeemAcquisitionCodeMutation } from "../api/acquisition-api";

export function SectionGameListingCodeRedemption({
	sectionGameListingId,
	initialCode = "",
	onCancel,
	onRedeemed,
}: {
	sectionGameListingId: string;
	initialCode?: string;
	onCancel?: () => void;
	onRedeemed?: () => void;
}) {
	const t = useTranslations("acquisition");
	const [code, setCode] = useState(initialCode);
	const [redeem, redemption] = useRedeemAcquisitionCodeMutation();
	const dispatch = useDispatch<AppDispatch>();

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!code.trim() || redemption.isLoading) {
			return;
		}

		const result = await redeem({ sectionGameListingId, code: code.trim() });
		if ("data" in result) {
			refreshUserAccess(dispatch);
			onRedeemed?.();
		}
	}

	if (redemption.data) {
		return (
			<div className={styles.sectionGameAction}>
				<Alert>
					<CheckCircle2 data-icon="inline-start"/>
					<AlertTitle>{t("codeRedeemed")}</AlertTitle>
					<AlertDescription>{t("institutionAccessActive")}</AlertDescription>
				</Alert>
				<Link className={buttonVariants({ size: "sm" })} href={`/library/${redemption.data.licenseId}/run`}><Play data-icon="inline-start"/>{t("runGame")}</Link>
				<Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/student"><Library data-icon="inline-start"/>{t("goToStudentPortal")}</Link>
			</div>
		);
	}

	return (
		<form className={styles.sectionGameAction} onSubmit={submit}>
			<label htmlFor={`acquisition-code-${sectionGameListingId}`}>{t("acquisitionCode")}</label>
			<input
				aria-label={t("acquisitionCode")}
				id={`acquisition-code-${sectionGameListingId}`}
				onChange={(event) => setCode(event.target.value)}
				autoComplete="off"
				placeholder={t("enterCode")}
				value={code}
			/>
			{redemption.error ? <Alert variant="destructive"><AlertTitle>{t("codeRedemptionFailed")}</AlertTitle><AlertDescription>{getApiErrorMessage(redemption.error, { generic: t("genericApiError"), request: t("requestApiError") })}</AlertDescription></Alert> : null}
			<div>
				<Button disabled={redemption.isLoading || !code.trim()} size="sm" type="submit">
					{redemption.isLoading ? <LoaderCircle className="animate-spin" data-icon="inline-start"/> : <KeyRound data-icon="inline-start"/>}
					{t("redeem")}
				</Button>
				{onCancel && <Button disabled={redemption.isLoading} onClick={onCancel} size="sm" type="button" variant="outline">{t("cancel")}</Button>}
			</div>
		</form>
	);
}