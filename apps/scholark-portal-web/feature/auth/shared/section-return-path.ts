const sectionReturnPathPattern = /^\/(?:section\/[a-z0-9]+(?:-[a-z0-9]+)*|(?:section\/listing|section-game-listing)\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/acquire(?:\?code=[0-9A-Fa-f-]{24,27}|\/success\?checkout_session_id=cs_[A-Za-z0-9_]{1,100})?|section-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/invite|redeem\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}(?:\?code=[0-9A-Fa-f-]{24,27})?)$/;

export function getSafeSectionReturnPath(value: unknown): string | undefined {
	if (typeof value !== 'string' || value.length > 200) {
		return undefined;
	}

	return sectionReturnPathPattern.test(value) ? value : undefined;
}

export function isSectionAcquisitionPath(pathname: string): boolean {
	return /^\/section\/listing\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/acquire\/?$/i.test(pathname);
}

export function getSafeLoginReturnPath(value: unknown): string | undefined {
	if (typeof value !== "string" || value.length > 1024 || /[\\\u0000-\u001f#]/.test(value)) return undefined;
	const path = value.split("?")[0]!;
	if (!/^\/(?:student|instructor|publisher|library|section|section-game-listing|profile|billing|support)(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(path)) return undefined;
	return value;
}
