import type { GetInstructorProfileQuery } from '../../core/feature/education/query/get.instructor.portal.query';
import type { GameLicenseRepository } from '../../core/feature/game/repository/game.license.repository';
import type { GetPublisherRevenueReportQuery } from '../../core/feature/publisher/query/get.publisher.revenue.report.query';
import { GetUserRolesQuery } from './get.user.roles.query';

describe('GetUserRolesQuery', () => {
	const hasClassroomLicense = jest.fn();
	const getInstructor = jest.fn();
	const hasPublisherAccess = jest.fn();
	const query = new GetUserRolesQuery(
		{ hasClassroomLicense } as unknown as GameLicenseRepository,
		{ execute: getInstructor } as unknown as GetInstructorProfileQuery,
		{ hasAccess: hasPublisherAccess } as unknown as GetPublisherRevenueReportQuery,
	);

	it.each([
		[false, false, false, []],
		[true, false, false, ['student']],
		[false, true, false, ['instructor']],
		[false, false, true, ['publisher_member']],
		[true, true, true, ['student', 'instructor', 'publisher_member']],
	])('derives roles from classroom, instructor, and publisher access', async (student, instructor, publisher, expected) => {
		hasClassroomLicense.mockResolvedValue(student);
		getInstructor.mockResolvedValue(instructor ? { id: 'instructor-1' } : undefined);
		hasPublisherAccess.mockResolvedValue(publisher);
		expect(await query.execute('user-1')).toEqual(expected);
		expect(hasClassroomLicense).toHaveBeenLastCalledWith('user-1');
		expect(getInstructor).toHaveBeenLastCalledWith('user-1');
		expect(hasPublisherAccess).toHaveBeenLastCalledWith('user-1');
	});
});