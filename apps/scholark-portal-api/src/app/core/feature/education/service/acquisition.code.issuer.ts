import { randomBytes } from 'node:crypto';

import { LockMode } from '@mikro-orm/core';
import { BadRequestException, Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import {
	GameAcquisitionEvent,
	GameAcquisitionEventActorType,
	GameAcquisitionEventType
} from '../../acquisition/model/game.acquisition.event.entity';
import { GameAcquisitionEventRepository } from '../../acquisition/repository/game.acquisition.event.repository';
import type { User } from '../../user/model/user.entity';
import {
	digestAcquisitionCode,
	digestAcquisitionRecipient,
	encryptAcquisitionCode,
	getAcquisitionCodeSuffix
} from '../model/acquisition.code.util';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../model/section.game.listing.entity';
import { AcquisitionCodeRepository } from '../repository/acquisition.code.repository';
import { SectionGameListingRepository } from '../repository/section.game.listing.repository';

@Injectable()
export class AcquisitionCodeIssuer {

	constructor(
		private readonly acquisitionCodeRepository: AcquisitionCodeRepository,
		private readonly acquisitionEventRepository: GameAcquisitionEventRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly listingRepository: SectionGameListingRepository,
	) {}

	issue(
		sectionGameListing: SectionGameListing,
		expiresAt: Date,
		quantity: number,
		actorUser: User,
		actorType: GameAcquisitionEventActorType,
		recipientEmail?: string,
	): Promise<string[]> {
		return this.unitOfWork.transactional(() => this.issueTransactional(sectionGameListing, expiresAt, quantity, actorUser, actorType, recipientEmail));
	}

	private async issueTransactional(
		originalListing: SectionGameListing,
		expiresAt: Date,
		quantity: number,
		actorUser: User,
		actorType: GameAcquisitionEventActorType,
		recipientEmail?: string,
	): Promise<string[]> {
		const expectedRevision = originalListing.editRevision;
		const sectionGameListing = await this.listingRepository.findOneBy({ id: originalListing.id }, { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });
		if (!sectionGameListing || sectionGameListing.editRevision !== expectedRevision) {
			throw new BadRequestException('The listing changed. Reload it before issuing a code.');
		}
		if (sectionGameListing.revisionOf || sectionGameListing.designatedPayor !== SectionGameListingDesignatedPayor.INSTITUTION) {
			throw new BadRequestException('Acquisition codes require an institution-funded section game listing.');
		}

		if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
			throw new BadRequestException('Expiry must be a future date.');
		}

		const codeList = Array.from({ length: quantity }, () => this.generateCode());
		const acquisitionCodeList = codeList.map((code) => this.acquisitionCodeRepository.create({
			codeDigest: digestAcquisitionCode(code),
			encryptedCode: recipientEmail ? undefined : encryptAcquisitionCode(code),
			recipientEmailDigest: recipientEmail ? digestAcquisitionRecipient(recipientEmail) : undefined,
			codeSuffix: getAcquisitionCodeSuffix(code),
			expiresAt,
			sectionGameListing,
		}));
		await this.acquisitionCodeRepository.saveBatch(acquisitionCodeList);
		await this.acquisitionEventRepository.saveBatch(acquisitionCodeList.map((acquisitionCode) => GameAcquisitionEvent.create({
			acquisitionCode,
			actorType,
			actorUser,
			eventType: GameAcquisitionEventType.CODE_ISSUED,
			metadata: {
				sectionGameListingId: sectionGameListing.id,
				expiresAt: expiresAt.toISOString(),
			},
		})));

		return codeList;
	}

	private generateCode(): string {
		return randomBytes(12).toString('hex').toUpperCase().match(/.{1,6}/g)!.join('-');
	}

}
