import type { EntityManager } from '@mikro-orm/postgresql';

import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';

export async function findInstructorId(entityManager: EntityManager, userId: string): Promise<string | undefined> {
	const link = await entityManager.findOne(InstructorUser, { user: userId }, { populate: ['instructor'] });
	return link?.instructor.id;
}

export async function getInstructorSectionMetadata(entityManager: EntityManager, userId: string, sectionId: string, options: { listingId?: string }) {
	const instructorId = await findInstructorId(entityManager, userId);
	if (!instructorId) {
		return undefined;
	}

	const section = await entityManager.findOne(
		Section,
		{ id: sectionId, instructorList: instructorId },
		{ populate: ['institution', 'courseList'] },
	);
	if (!section) {
		return undefined;
	}

	const sectionGameListingList = await entityManager.find(
		SectionGameListing,
		{ section: section.id!, ...(options.listingId && { id: options.listingId }) },
		{ populate: ['gameVersion.game.publisher', 'customization'], orderBy: { createdAt: 'ASC' } },
	);

	return { section, sectionGameListingList };
}
