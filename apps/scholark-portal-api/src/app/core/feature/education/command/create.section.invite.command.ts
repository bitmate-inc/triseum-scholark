import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { GameAcquisitionEventActorType } from '../../acquisition/model/game.acquisition.event.entity';
import { getSectionListingAvailability } from '../model/section.game.availability';
import { InstructorUserRepository } from '../repository/instructor.user.repository';
import { SectionGameListingRepository } from '../repository/section.game.listing.repository';
import { AcquisitionCodeIssuer } from '../service/acquisition.code.issuer';

@Injectable()
export class CreateSectionInviteCommand {

	constructor(
		private readonly instructorUserRepository: InstructorUserRepository,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly acquisitionCodeIssuer: AcquisitionCodeIssuer,
	) {}

	async execute(userId: string, sectionId: string, sectionGameListingId: string): Promise<{ code: string; expiresAt: Date }> {
		const link = await this.instructorUserRepository.findByUserId(userId);
		const listing = link && await this.listingRepository.findForInstructor(sectionGameListingId, sectionId, link.instructor.id!);
		if (!listing) {
			throw new NotFoundException('Section game listing not found.');
		}
		if (getSectionListingAvailability(listing).state !== 'live') {
			throw new BadRequestException('The section game is not open for acquisitions.');
		}
		const supportEnd = listing.gameVersion.supportedUntil
			? Date.parse(`${listing.gameVersion.supportedUntil}T00:00:00Z`) + 86_400_000 : Infinity;
		const expiresAt = new Date(Math.min(listing.endAt.getTime(), listing.licenseEndAt?.getTime() ?? Infinity, supportEnd));
		const [code] = await this.acquisitionCodeIssuer.issue(
			listing, expiresAt, 1, link!.user, GameAcquisitionEventActorType.USER,
		);
		return { code, expiresAt };
	}

}
