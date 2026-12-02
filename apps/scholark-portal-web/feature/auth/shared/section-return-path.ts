const sectionReturnPathPattern = /^\/(?:section\/[a-z0-9]+(?:-[a-z0-9]+)*|section-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/(?:acquire|invite))$/;

export function getSafeSectionReturnPath(value: unknown): string | undefined {
	if (typeof value !== 'string' || value.length > 200) {
		return undefined;
	}

	return sectionReturnPathPattern.test(value) ? value : undefined;
}