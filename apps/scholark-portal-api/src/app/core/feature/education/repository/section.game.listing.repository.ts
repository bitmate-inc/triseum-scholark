import { EntityRepository, LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SectionGameListing } from '../model/section.game.listing.entity';

@Injectable()
export class SectionGameListingRepository extends MikroOrmEntityRepository<SectionGameListing> {

	constructor(
		@InjectRepository(SectionGameListing) repository: EntityRepository<SectionGameListing>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SectionGameListing, repository, transactionContext);
	}

	async findForInstructor(id: string, sectionId: string, instructorId: string, lockMode?: LockMode): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id, section: { id: sectionId, instructorList: instructorId } },
			{ lockMode, populate: ['gameVersion.game'] },
		)) ?? undefined;
	}

	findBySectionAndGameVersion(
		sectionId: string,
		gameVersionId: string,
		excludingListingId?: string,
	): Promise<SectionGameListing[]> {
		const where = excludingListingId
			? { section: sectionId, gameVersion: gameVersionId, id: { $ne: excludingListingId } }
			: { section: sectionId, gameVersion: gameVersionId };
		return this.repository.find(where);
	}

	async findForLicenseIssuance(id: string): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id },
			{
				lockMode: LockMode.PESSIMISTIC_WRITE,
				populate: ['section.institution', 'customization', 'gameVersion.game'],
			},
		)) ?? undefined;
	}

	async findForAcquisition(id: string): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id, publishedAt: { $lte: new Date() } },
			{
				populate: [
					'section.institution',
					'customization',
					'gameVersion.game',
					'gameVersion.game.publisher',
					'gameVersion.game.taxonomyList.taxonomyTerm',
				] as never,
			},
		)) ?? undefined;
	}

	async findDueForGradeFreeze(now: Date): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ gradesFrozenAt: null, endAt: { $lt: now } },
			{ orderBy: { endAt: 'ASC', id: 'ASC' }, lockMode: LockMode.PESSIMISTIC_PARTIAL_WRITE, refresh: true },
		)) ?? undefined;
	}


	async queueGradeRecalculation(id: string): Promise<void> {
		await this.repository.nativeUpdate({ id }, { gradesFrozenAt: null, gradeFreezeCursor: null });
	}

}
