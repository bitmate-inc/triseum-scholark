import { isClassroomReturnPath } from './classroom.return.path';

describe(isClassroomReturnPath.name, () => {
	it.each([
		'/classroom/biology-101',
		'/classroom-game-listing/00000000-0000-4000-8000-000000000123/acquire',
	])('accepts %s', value => {
		expect(isClassroomReturnPath(value)).toBe(true);
	});

	it.each([
		'https://example.com',
		'//example.com',
		'/classroom/%2e%2e',
		'/classroom/../library',
		'/classroom/biology-101?next=/library',
		'/classroom-game-listing/not-a-uuid/acquire',
		'/library',
	])('rejects %s', value => {
		expect(isClassroomReturnPath(value)).toBe(false);
	});
});