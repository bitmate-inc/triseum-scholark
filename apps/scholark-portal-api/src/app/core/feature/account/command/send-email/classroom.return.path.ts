export const CLASSROOM_RETURN_PATH_PATTERN = /^\/(?:classroom\/[a-z0-9]+(?:-[a-z0-9]+)*|classroom-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/acquire)$/;

export function isClassroomReturnPath(value: unknown): value is string {
	return typeof value === 'string'
		&& value.length <= 200
		&& CLASSROOM_RETURN_PATH_PATTERN.test(value);
}