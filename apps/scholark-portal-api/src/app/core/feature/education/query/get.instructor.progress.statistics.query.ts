import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { getInstructorGameProgressStatistics } from './get.instructor.game.progress.statistics';
import { getInstructorSectionMetadata } from './get.instructor.section.metadata.query';

@Injectable()
export class GetInstructorProgressStatisticsQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, sectionId: string, listingId: string) {
		const metadata = await getInstructorSectionMetadata(this.entityManager, userId, sectionId, { listingId });
		const listing = metadata?.sectionGameListingList[0];
		return listing ? getInstructorGameProgressStatistics(this.entityManager, listing) : undefined;
	}

}
