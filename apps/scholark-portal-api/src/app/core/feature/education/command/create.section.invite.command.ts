import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { GameAcquisitionEventActorType } from '../../game/model/game.acquisition.event.entity';
import { User } from '../../user/model/user.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { GetInstructorProfileQuery } from '../query/get.instructor.portal.query';
import { AcquisitionCodeIssuer } from '../service/acquisition.code.issuer';

@Injectable()
export class CreateSectionInviteCommand {

	constructor(
		private readonly entityManager: EntityManager,
		private readonly getInstructorProfileQuery: GetInstructorProfileQuery,
		private readonly acquisitionCodeIssuer: AcquisitionCodeIssuer,
	) {}

	async execute(userId: string, sectionId: string, sectionGameListingId: string): Promise<{ code: string; expiresAt: Date }> {
		const instructor = await this.getInstructorProfileQuery.execute(userId);
		const listing = instructor?.id && await this.entityManager.findOne(
			SectionGameListing,
			{ id: sectionGameListingId, section: { id: sectionId, instructorList: instructor.id } },
			{ populate: ['gameVersion.game'] },
		);
		if (!listing) {
			throw new NotFoundException('Section game listing not found.');
		}
		if (!listing.canBeAcquired()) {
			throw new BadRequestException('The section game is not open for acquisitions.');
		}
		const expiresAt = listing.licenseEndAt && listing.licenseEndAt < listing.endAt ? listing.licenseEndAt : listing.endAt;
		const [code] = await this.acquisitionCodeIssuer.issue(
			listing, expiresAt, 1, this.entityManager.getReference(User, userId), GameAcquisitionEventActorType.USER,
		);
		return { code, expiresAt };
	}

}
