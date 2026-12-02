export const SECTION_RETURN_PATH_PATTERN = /^\/(?:section\/[a-z0-9]+(?:-[a-z0-9]+)*|section-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/(?:acquire|invite))$/;

export function isSectionReturnPath(value: unknown): value is string {
	return typeof value === 'string'
		&& value.length <= 200
		&& SECTION_RETURN_PATH_PATTERN.test(value);
}