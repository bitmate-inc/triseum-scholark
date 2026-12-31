import { Injectable, NotFoundException } from '@nestjs/common';

import { GameAcquisitionEventActorType } from '../../acquisition/model/game.acquisition.event.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { AcquisitionCodeIssuer } from '../../education/service/acquisition.code.issuer';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';

export interface CreateAdminAcquisitionCodesCommandData {
	expiresAt: string;
	sectionGameListingId: string;
	quantity: number;
}

@Injectable()
export class CreateAdminAcquisitionCodesCommand {

	constructor(
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly userRepository: UserEntityRepository,
		private readonly acquisitionCodeIssuer: AcquisitionCodeIssuer,
	) {}

	async execute(data: CreateAdminAcquisitionCodesCommandData, issuedByUserId: string): Promise<string[]> {
		const sectionGameListing = await this.sectionGameListingRepository.findOneBy({ id: data.sectionGameListingId });
		if (!sectionGameListing) {
			throw new NotFoundException('Section game listing not found.');
		}
		const actorUser = await this.userRepository.findOneBy({ id: issuedByUserId });
		if (!actorUser) {
			throw new NotFoundException('Admin user not found.');
		}
		return this.acquisitionCodeIssuer.issue(
			sectionGameListing, new Date(data.expiresAt), data.quantity, actorUser, GameAcquisitionEventActorType.ADMIN,
		);
	}

}
