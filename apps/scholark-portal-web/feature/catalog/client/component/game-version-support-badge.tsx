"use client";

import { Badge } from "@repo/ui/badge";
import { useNow, useTranslations } from "next-intl";

export function GameVersionSupportBadge({ supportedUntil }: { supportedUntil?: string }) {
	const now = useNow();
	const t = useTranslations("catalog");

	if (!supportedUntil || supportedUntil >= now.toISOString().slice(0, 10)) {
		return null;
	}

	return <Badge className="ml-2" variant="outline">{t("gameVersionSupportEnded")}</Badge>;
}
