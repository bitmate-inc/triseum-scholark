import { isSectionReturnPath } from './section.return.path';

describe(isSectionReturnPath.name, () => {
	it.each([
		'/section/biology-101',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/invite',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/acquire',
	])('accepts %s', value => {
		expect(isSectionReturnPath(value)).toBe(true);
	});

	it.each([
		'https://example.com',
		'//example.com',
		'/section/%2e%2e',
		'/section/../library',
		'/section/biology-101?next=/library',
		'/section-game-listing/not-a-uuid/acquire',
		'/library',
	])('rejects %s', value => {
		expect(isSectionReturnPath(value)).toBe(false);
	});
});