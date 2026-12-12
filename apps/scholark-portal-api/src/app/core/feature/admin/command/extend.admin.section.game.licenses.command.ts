import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';

@Injectable()
export class ExtendAdminSectionGameLicensesCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(listingId: string, licenseIds: string[], endAt: Date): Promise<void> {
		await this.entityManager.transactional(async (em) => {
			const licenses = await em.find(GameLicense, { id: { $in: licenseIds }, sectionGameListing: listingId }, {
				lockMode: LockMode.PESSIMISTIC_WRITE, orderBy: { id: 'asc' },
			});
			if (licenses.length !== licenseIds.length) {
				throw new NotFoundException('One or more licenses do not belong to this assignment.');
			}
			if (endAt <= new Date() || licenses.some((license) => endAt <= license.endAt)) {
				throw new BadRequestException('The new end date must be in the future and after every selected license end date.');
			}
			for (const license of licenses) license.endAt = endAt;
			await em.flush();
		});
	}

}
