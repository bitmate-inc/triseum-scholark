import { randomBytes } from 'node:crypto';

import { BadRequestException, Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import {
	GameAcquisitionEvent,
	GameAcquisitionEventActorType,
	GameAcquisitionEventType
} from '../../game/model/game.acquisition.event.entity';
import { GameAcquisitionEventRepository } from '../../game/repository/game.acquisition.event.repository';
import type { User } from '../../user/model/user.entity';
import {
	digestAcquisitionCode,
	encryptAcquisitionCode,
	getAcquisitionCodeSuffix
} from '../model/acquisition.code.util';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../model/section.game.listing.entity';
import { AcquisitionCodeRepository } from '../repository/acquisition.code.repository';

@Injectable()
export class AcquisitionCodeIssuer {

	constructor(
		private readonly acquisitionCodeRepository: AcquisitionCodeRepository,
		private readonly acquisitionEventRepository: GameAcquisitionEventRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	issue(
		sectionGameListing: SectionGameListing,
		expiresAt: Date,
		quantity: number,
		actorUser: User,
		actorType: GameAcquisitionEventActorType,
	): Promise<string[]> {
		return this.unitOfWork.transactional(() => this.issueTransactional(sectionGameListing, expiresAt, quantity, actorUser, actorType));
	}

	private async issueTransactional(
		sectionGameListing: SectionGameListing,
		expiresAt: Date,
		quantity: number,
		actorUser: User,
		actorType: GameAcquisitionEventActorType,
	): Promise<string[]> {
		if (sectionGameListing.designatedPayor !== SectionGameListingDesignatedPayor.INSTITUTION) {
			throw new BadRequestException('Acquisition codes require an institution-funded section game listing.');
		}

		if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
			throw new BadRequestException('Expiry must be a future date.');
		}

		const codeList = Array.from({ length: quantity }, () => this.generateCode());
		const acquisitionCodeList = codeList.map((code) => this.acquisitionCodeRepository.create({
			codeDigest: digestAcquisitionCode(code),
			encryptedCode: encryptAcquisitionCode(code),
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
