import { Injectable } from '@nestjs/common';

import { GetInstructorProfileQuery } from '../../education/query/get.instructor.portal.query';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { GetPublisherAccessQuery } from '../../publisher/query/get.publisher.access.query';

export type UserRole = 'student' | 'instructor' | 'publisher_member' | 'institution_member';

@Injectable()
export class GetUserRolesQuery {

	constructor(
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly getInstructorProfileQuery: GetInstructorProfileQuery,
		private readonly getPublisherAccessQuery: GetPublisherAccessQuery,
	) {}

	async execute(userId: string): Promise<UserRole[]> {
		const [hasSectionLicense, instructor, hasPublisherAccess] = await Promise.all([
			this.gameLicenseRepository.hasSectionLicense(userId),
			this.getInstructorProfileQuery.execute(userId),
			this.getPublisherAccessQuery.execute(userId),
		]);
		const roles: UserRole[] = [];
		if (hasSectionLicense) roles.push('student');
		if (instructor) roles.push('instructor');
		if (hasPublisherAccess) roles.push('publisher_member');
		return roles;
	}

}