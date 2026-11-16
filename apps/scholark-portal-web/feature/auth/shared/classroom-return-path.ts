const classroomReturnPathPattern = /^\/(?:classroom\/[a-z0-9]+(?:-[a-z0-9]+)*|classroom-game-listing\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\/acquire)$/;

export function getSafeClassroomReturnPath(value: unknown): string | undefined {
	if (typeof value !== 'string' || value.length > 200) {
		return undefined;
	}

	return classroomReturnPathPattern.test(value) ? value : undefined;
}