import type { GetInstructorProfileQuery } from '../../education/query/get.instructor.portal.query';
import type { GameLicenseRepository } from '../../game/repository/game.license.repository';
import type { GetPublisherAccessQuery } from '../../publisher/query/get.publisher.access.query';
import { GetUserRolesQuery } from './get.user.roles.query';

describe('GetUserRolesQuery', () => {
	const hasSectionLicense = jest.fn();
	const getInstructor = jest.fn();
	const hasPublisherAccess = jest.fn();
	const query = new GetUserRolesQuery(
		{ hasSectionLicense } as unknown as GameLicenseRepository,
		{ execute: getInstructor } as unknown as GetInstructorProfileQuery,
		{ execute: hasPublisherAccess } as unknown as GetPublisherAccessQuery,
	);

	it.each([
		[false, false, false, []],
		[true, false, false, ['student']],
		[false, true, false, ['instructor']],
		[false, false, true, ['publisher_member']],
		[true, true, true, ['student', 'instructor', 'publisher_member']],
	])('derives roles from section, instructor, and publisher access', async (student, instructor, publisher, expected) => {
		hasSectionLicense.mockResolvedValue(student);
		getInstructor.mockResolvedValue(instructor ? { id: 'instructor-1' } : undefined);
		hasPublisherAccess.mockResolvedValue(publisher);
		expect(await query.execute('user-1')).toEqual(expected);
		expect(hasSectionLicense).toHaveBeenLastCalledWith('user-1');
		expect(getInstructor).toHaveBeenLastCalledWith('user-1');
		expect(hasPublisherAccess).toHaveBeenLastCalledWith('user-1');
	});
});