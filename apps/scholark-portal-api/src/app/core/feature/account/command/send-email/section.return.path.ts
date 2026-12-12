export const SECTION_RETURN_PATH_PATTERN = /^\/(?:section\/[a-z0-9]+(?:-[a-z0-9]+)*|(?:section\/listing|section-game-listing)\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/acquire(?:\?code=[0-9A-Fa-f-]{24,27}|\/success\?checkout_session_id=cs_[A-Za-z0-9_]{1,100})?|section-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/invite|redeem\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}(?:\?code=[0-9A-Fa-f-]{24,27})?)$/;

export function isSectionReturnPath(value: unknown): value is string {
	return typeof value === 'string'
		&& value.length <= 200
		&& SECTION_RETURN_PATH_PATTERN.test(value);
}