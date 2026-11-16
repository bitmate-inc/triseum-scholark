import { Injectable } from '@nestjs/common';

import { GetInstructorProfileQuery } from '../../core/feature/education/query/get.instructor.portal.query';
import { GameLicenseRepository } from '../../core/feature/game/repository/game.license.repository';
import { GetPublisherRevenueReportQuery } from '../../core/feature/publisher/query/get.publisher.revenue.report.query';

export type UserRole = 'student' | 'instructor' | 'publisher_member' | 'institution_member';

@Injectable()
export class GetUserRolesQuery {

	constructor(
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly getInstructorProfileQuery: GetInstructorProfileQuery,
		private readonly getPublisherRevenueReportQuery: GetPublisherRevenueReportQuery,
	) {}

	async execute(userId: string): Promise<UserRole[]> {
		const [hasClassroomLicense, instructor, hasPublisherAccess] = await Promise.all([
			this.gameLicenseRepository.hasClassroomLicense(userId),
			this.getInstructorProfileQuery.execute(userId),
			this.getPublisherRevenueReportQuery.hasAccess(userId),
		]);
		const roles: UserRole[] = [];
		if (hasClassroomLicense) roles.push('student');
		if (instructor) roles.push('instructor');
		if (hasPublisherAccess) roles.push('publisher_member');
		return roles;
	}

}