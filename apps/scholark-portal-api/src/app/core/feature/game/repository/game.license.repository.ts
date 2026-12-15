import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GameLicense } from '../model/game.license.entity';
import { GameVersion } from '../model/game.version.entity';

@Injectable()
export class GameLicenseRepository extends MikroOrmEntityRepository<GameLicense> {

	constructor(
		@InjectRepository(GameLicense) repository: EntityRepository<GameLicense>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GameLicense, repository, transactionContext);
	}

	async hasSectionLicense(userId: string): Promise<boolean> {
		const license = await this.repository.findOne(
			{ sectionGameListing: { $ne: null }, user: userId },
			{ fields: ['id'] },
		);
		return license !== null;
	}

	async findActiveByUserAndConfiguration(
		userId: string,
		gameVersion: GameVersion,
		language: string,
		courseType: GameLicense['courseType'],
	): Promise<GameLicense | undefined> {
		const now = new Date();
		return (await this.repository.findOne(
			{
				endAt: { $gt: now },
				gameVersion,
				language,
				courseType,
				startAt: { $lte: now },
				user: userId,
			},
			{ orderBy: { endAt: 'desc' } },
		)) ?? undefined;
	}

	async findByUserAndSectionGameListing(userId: string, sectionGameListingId: string): Promise<GameLicense | undefined> {
		const now = new Date();
		return (await this.repository.findOne({
			sectionGameListing: sectionGameListingId,
			endAt: { $gt: now },
			startAt: { $lte: now },
			user: userId,
		})) ?? undefined;
	}

	findForGradingBatch(sectionGameListing: string, afterId?: string): Promise<GameLicense[]> {
		return this.repository.find(
			{ sectionGameListing, ...(afterId && { id: { $gt: afterId } }) },
			{ populate: ['gameVersion'], orderBy: { id: 'ASC' }, limit: 100 },
		);
	}

	async findOwnedForContent(userId: string, id: string) {
		return (await this.repository.findOne(
			{ id, user: userId },
			{
				fields: ['id', 'startAt', 'endAt', 'gameVersion.id', 'gameVersion.editRevision', 'gameVersion.runtimeHistory', 'gameVersion.publisherVersion', 'gameVersion.runUrl', 'gameVersion.supportedUntil'],
				populate: ['gameVersion'],
			},
		)) ?? undefined;
	}

	findOwnedById(userId: string, licenseId: string): Promise<GameLicense | undefined> {
		return this.findOneBy(
			{ id: licenseId, user: userId },
			{
				relations: {
					gameVersion: { game: true },
					customization: true,
					sectionGameListing: true,
				},
			},
		);
	}

}
