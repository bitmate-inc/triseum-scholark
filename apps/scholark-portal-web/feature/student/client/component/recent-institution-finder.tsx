"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useEffect } from "react";

import { useRouter } from "../../../../i18n/navigation";
import { useGetUserLibraryQuery } from "../../../library/client/api/library-api";

export function RecentInstitutionFinder({ children }: { children: ReactNode }) {
	const t = useTranslations("academicPages");
	const router = useRouter();
	const { data, isFetching, isError } = useGetUserLibraryQuery({ limit: 1 }, { refetchOnMountOrArgChange: true });

	const institutionSlug = !isFetching && !isError
		? data?.institutionList?.find(({ id }) => id === data.recentInstitutionId)?.slug
		: undefined;

	useEffect(() => {
		if (institutionSlug) router.replace(`/student/sections/${encodeURIComponent(institutionSlug)}`);
	}, [institutionSlug, router]);

	if (isFetching || institutionSlug) return <p role="status">{t("findingRecentInstitution")}</p>;
	return children;
}
