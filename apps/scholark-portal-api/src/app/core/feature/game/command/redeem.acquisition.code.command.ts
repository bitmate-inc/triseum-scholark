import { Injectable } from '@nestjs/common';
import {
	IsNotEmpty,
	IsString,
	IsUUID,
} from 'class-validator';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { CommandResult } from '../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { ValidationResult } from '../../../../../lib/validator/model/validation.result';
import { Validator } from '../../../infrastructure/validation/validator/validator';
import { Currency } from '../../../shared/commerce/model/currency';
import { Money } from '../../../shared/commerce/model/money.entity';
import { AcquisitionCode } from '../../education/model/acquisition.code.entity';
import { digestAcquisitionCode, digestAcquisitionRecipient } from '../../education/model/acquisition.code.util';
import { getSectionListingAvailability } from '../../education/model/section.game.availability';
import { SectionGameListing , SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { AcquisitionCodeRepository } from '../../education/repository/acquisition.code.repository';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { GameAcquisition, GameAcquisitionMechanism } from '../model/game.acquisition.entity';
import {
	GameAcquisitionEvent,
	GameAcquisitionEventActorType,
	GameAcquisitionEventType
} from '../model/game.acquisition.event.entity';
import { GameLicense } from '../model/game.license.entity';
import { isGameVersionSupported } from '../model/game.version.entity';
import { GameAcquisitionEventRepository } from '../repository/game.acquisition.event.repository';
import { GameAcquisitionRepository } from '../repository/game.acquisition.repository';
import { GameLicenseRepository } from '../repository/game.license.repository';

export class RedeemAcquisitionCodeCommandData extends StaticFactory {

	@IsUUID()
	userId!: string;

	@IsUUID()
	sectionGameListingId!: string;

	@IsString()
	@IsNotEmpty()
	code!: string;

}

export class RedeemAcquisitionCodeCommandResult extends CommandResult {

	sectionGameListing?: SectionGameListing;

	license?: GameLicense;

	static invalidCodeFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Acquisition code is invalid or unavailable'),
		});
	}

	static unavailableFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Section game listing is unavailable'),
		});
	}

	static alreadyAcquiredFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Section game listing already acquired'),
		});
	}

}

@Injectable()
export class RedeemAcquisitionCodeCommand {

	constructor(
		private readonly validator: Validator,
		private readonly acquisitionCodeRepository: AcquisitionCodeRepository,
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly gameAcquisitionRepository: GameAcquisitionRepository,
		private readonly acquisitionEventRepository: GameAcquisitionEventRepository,
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly userRepository: UserEntityRepository,
	) {}

	async resolvePreviousInvite(data: RedeemAcquisitionCodeCommandData): Promise<string | undefined> {
		const [code, user] = await Promise.all([
			this.acquisitionCodeRepository.findForRedemption(digestAcquisitionCode(data.code)),
			this.userRepository.findOneBy({ id: data.userId }),
		]);
		const listing = code?.sectionGameListing;
		if (!code || code.revokedAt || code.expiresAt <= new Date() || !user?.isActive() || !listing?.revisionOf
			|| (listing.revisionOf !== data.sectionGameListingId && listing.id !== data.sectionGameListingId)
			|| listing.designatedPayor !== SectionGameListingDesignatedPayor.INSTITUTION
			|| (code.recipientEmailDigest && code.recipientEmailDigest !== digestAcquisitionRecipient(user.email))) {
			return undefined;
		}
		return listing.id;
	}

	async execute(data: RedeemAcquisitionCodeCommandData): Promise<RedeemAcquisitionCodeCommandResult> {
		return this.unitOfWork.transactional(() => this.executeTransactional(data));
	}

	private async executeTransactional(data: RedeemAcquisitionCodeCommandData): Promise<RedeemAcquisitionCodeCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return RedeemAcquisitionCodeCommandResult.fail({ validationResult });
		}

		const requestedListing = await this.sectionGameListingRepository.findForLicenseIssuance(data.sectionGameListingId);
		const user = await this.userRepository.findOneBy({ id: data.userId });
		const acquisitionCode = await this.acquisitionCodeRepository.findForRedemption(digestAcquisitionCode(data.code));

		const codeListing = acquisitionCode?.sectionGameListing;
		const sectionGameListing = codeListing?.revisionOf === data.sectionGameListingId
			? await this.sectionGameListingRepository.findForLicenseIssuance(codeListing.id!)
			: requestedListing;

		const now = new Date();
		if (!sectionGameListing || !user || (sectionGameListing.revisionOf
			? !sectionGameListing.isAvailable(now) || !isGameVersionSupported(sectionGameListing.gameVersion, now)
				|| (sectionGameListing.customization && !sectionGameListing.customization.isPublished(now))
			: getSectionListingAvailability(sectionGameListing, now).state !== 'live')) {
			return RedeemAcquisitionCodeCommandResult.unavailableFail();
		}

		if (!this.isInstitutionFunded(sectionGameListing, acquisitionCode)) {
			return RedeemAcquisitionCodeCommandResult.invalidCodeFail();
		}

		if (sectionGameListing.licenseEndAt != null && sectionGameListing.licenseEndAt <= now) {
			return RedeemAcquisitionCodeCommandResult.unavailableFail();
		}
		if (acquisitionCode.expiresAt <= now) {
			return RedeemAcquisitionCodeCommandResult.invalidCodeFail();
		}

		const existingLicense = await this.gameLicenseRepository.findByUserAndSectionGameListing(
			data.userId,
			sectionGameListing.id!,
		);
		if (existingLicense) {
			return RedeemAcquisitionCodeCommandResult.alreadyAcquiredFail();
		}

		const redemption = await this.acquisitionCodeRepository.claim(acquisitionCode, data.userId, now, user);
		if (!redemption) {
			return RedeemAcquisitionCodeCommandResult.invalidCodeFail();
		}

		const license = await this.gameLicenseRepository.save(GameLicense.createForListing(
			sectionGameListing,
			{
				sectionGameListing: sectionGameListing,
				customization: sectionGameListing.customization,
				courseType: sectionGameListing.courseType,
				gameVersion: sectionGameListing.gameVersion,
				language: sectionGameListing.language,
				user,
			},
			now,
		));

		const acquisition = await this.gameAcquisitionRepository.save(GameAcquisition.create({
			sectionGameListing: sectionGameListing,
			codeRedemption: redemption,
			license,
			mechanism: GameAcquisitionMechanism.INSTITUTION_FUNDED,
			price: Money.create({ currency: Currency.USD, minorUnitAmount: 0 }),
			user,
		}));
		await this.acquisitionEventRepository.save(GameAcquisitionEvent.create({
			acquisition,
			acquisitionCode,
			actorType: GameAcquisitionEventActorType.USER,
			actorUser: user,
			eventType: GameAcquisitionEventType.CODE_REDEEMED,
			metadata: { redemptionId: redemption.id },
		}));

		return RedeemAcquisitionCodeCommandResult.success({ sectionGameListing, license });
	}

	private isInstitutionFunded(
		sectionGameListing: SectionGameListing,
		acquisitionCode?: AcquisitionCode,
	): acquisitionCode is AcquisitionCode {
		return !!acquisitionCode
			&& acquisitionCode.sectionGameListing?.id === sectionGameListing.id
			&& sectionGameListing.designatedPayor === SectionGameListingDesignatedPayor.INSTITUTION;
	}

}
