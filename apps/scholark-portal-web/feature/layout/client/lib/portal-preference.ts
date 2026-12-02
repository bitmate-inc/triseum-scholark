export type PortalPath = "/student" | "/instructor" | "/publisher";

const lastPortalStorageKey = "scholark:last-portal";

export function getPortalForPath(pathname: string): PortalPath | undefined {
	if (pathname === "/student" || pathname.startsWith("/student/")) return "/student";
	if (pathname === "/instructor" || pathname.startsWith("/instructor/")) return "/instructor";
	if (pathname === "/publisher" || pathname.startsWith("/publisher/")) return "/publisher";
	if (pathname.startsWith("/section") || pathname.startsWith("/section-game") || pathname.startsWith("/library")) return "/student";

	return undefined;
}

export function getPreferredPortal(roles: readonly string[]): PortalPath {
	if (typeof window === "undefined") return "/student";

	try {
		const lastPortal = window.localStorage.getItem(lastPortalStorageKey);
		if (lastPortal === "/instructor" && roles.includes("instructor")) return lastPortal;
		if (lastPortal === "/publisher" && roles.includes("publisher_member")) return lastPortal;
	} catch {
		return "/student";
	}

	return "/student";
}

export function rememberPortal(portal: PortalPath): void {
	try {
		window.localStorage.setItem(lastPortalStorageKey, portal);
	} catch {
		return;
	}
}