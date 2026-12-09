import type { UserLibraryItem } from "../../../library/client/api/library-api";

export function getRecentInstitution(itemList: UserLibraryItem[]) {
	let latestActivity = -Infinity;
	let recentInstitution: NonNullable<UserLibraryItem["section"]>["institution"];

	for (const item of itemList) {
		const institution = item.section?.institution;
		const activity = Date.parse(item.progress?.updatedAt ?? "");
		if (institution && activity > latestActivity) {
			latestActivity = activity;
			recentInstitution = institution;
		}
	}

	return recentInstitution;
}
