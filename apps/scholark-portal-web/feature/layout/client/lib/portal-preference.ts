export type PortalPath = "/student" | "/instructor" | "/publisher";

const lastPortalStorageKey = "scholark:last-portal";

export function getPortalForPath(pathname: string): PortalPath | undefined {
	if (pathname === "/student" || pathname.startsWith("/student/")) return "/student";
	if (pathname === "/instructor" || pathname.startsWith("/instructor/")) return "/instructor";
	if (pathname === "/publisher" || pathname.startsWith("/publisher/")) return "/publisher";
	if (pathname.startsWith("/section") || pathname.startsWith("/section-game") || pathname.startsWith("/library")) return "/student";

	return undefined;
}

type Session = { id: string; roles: readonly string[] };

export function isAllowedPortal(portal: string, roles: readonly string[]): portal is PortalPath {
	return portal === "/student" || (portal === "/instructor" && roles.includes("instructor"))
		|| (portal === "/publisher" && roles.includes("publisher_member"));
}

export function getPreferredPortal({ id, roles }: Session): PortalPath {
	try {
		const lastPortal = window.localStorage.getItem(`${lastPortalStorageKey}:${id}`);
		if (lastPortal && isAllowedPortal(lastPortal, roles)) return lastPortal;
	} catch {
		// Storage can be disabled or unavailable during server rendering.
	}
	if (roles.includes("instructor")) return "/instructor";
	if (roles.includes("publisher_member")) return "/publisher";
	return "/student";
}

export function rememberPortal(id: string, portal: PortalPath): void {
	try {
		window.localStorage.setItem(`${lastPortalStorageKey}:${id}`, portal);
	} catch {
		return;
	}
}

export function getLoginDestination(session: Session, backTo?: string): string {
	if (backTo) {
		const portal = getPortalForPath(backTo.split("?")[0]!);
		if (!portal || isAllowedPortal(portal, session.roles)) return backTo;
	}
	return getPreferredPortal(session);
}
