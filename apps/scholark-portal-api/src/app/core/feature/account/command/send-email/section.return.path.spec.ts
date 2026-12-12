import { isSectionReturnPath } from './section.return.path';

describe(isSectionReturnPath.name, () => {
	it.each([
		'/section/biology-101',
		'/section/listing/00000000-0000-4000-8000-000000000123/acquire',
		'/section/listing/00000000-0000-4000-8000-000000000123/acquire?code=C6F721-8BD98F-CBBF95-5D2C6E',
		'/section/listing/00000000-0000-4000-8000-000000000123/acquire/success?checkout_session_id=cs_test_abc123',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/invite',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/acquire',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/acquire?code=C6F721-8BD98F-CBBF95-5D2C6E',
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
		'/section/listing/00000000-0000-4000-8000-000000000123/acquire/success?checkout_session_id=cs_test_abc123&next=/library',
		'/section-game-listing/00000000-0000-4000-8000-000000000123/acquire?code=C6F721-8BD98F-CBBF95-5D2C6E&next=/library',
		'/library',
	])('rejects %s', value => {
		expect(isSectionReturnPath(value)).toBe(false);
	});
});