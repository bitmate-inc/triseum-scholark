import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { getSectionListingAvailability } from '../model/section.game.availability';
import { getInstructorSectionMetadata } from './get.instructor.section.metadata.query';
import { getListingAcquisitionCodes } from './get.listing.acquisition.codes';

@Injectable()
export class GetInstructorAcquisitionLinksQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, sectionId: string, listingId: string) {
		const metadata = await getInstructorSectionMetadata(this.entityManager, userId, sectionId, { listingId });
		const listing = metadata?.sectionGameListingList[0];
		if (!listing) return undefined;
		return {
			designatedPayor: listing.designatedPayor,
			canEmail: getSectionListingAvailability(listing).state === 'live',
			codeList: listing.designatedPayor === 'institution'
				? await getListingAcquisitionCodes(this.entityManager, listingId, true) : [],
		};
	}

}
