import { Injectable } from '@nestjs/common';
import { Exclude } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { CommandResult } from '../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { ValidationResult } from '../../../../../lib/validator/model/validation.result';
import { Validator } from '../../../infrastructure/validation/validator/validator';
import { SectionGameListing , SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { GameLicense } from '../../game/model/game.license.entity';
import { isGameVersionSupported } from '../../game/model/game.version.entity';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { GameAcquisition, GameAcquisitionMechanism } from '../model/game.acquisition.entity';
import { GamePaymentAttempt } from '../model/game.payment.attempt.entity';
import { GameAcquisitionRepository } from '../repository/game.acquisition.repository';

export class AcquireSectionGameListingCommandData extends StaticFactory {

	@IsUUID()
	userId!: string;

	@IsUUID()
	sectionGameListingId!: string;

	@IsNotEmpty()
	paymentAttempt!: GamePaymentAttempt;

}

export class AcquireSectionGameListingCommandResult extends CommandResult {

	sectionGameListing?: SectionGameListing;

	@Exclude()
	acquisition?: GameAcquisition;

	@Exclude()
	license?: GameLicense;

	static sectionGameListingNotFoundFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Section game listing not found'),
		});
	}

	static sectionGameListingUnavailableFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Section game listing is not available'),
		});
	}

	static sectionGameListingAlreadyAcquiredFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Section game listing already acquired'),
		});
	}

	static userNotFoundFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('User not found'),
		});
	}

}

@Injectable()
export class AcquireSectionGameListingCommand {

	constructor(
		private readonly validator: Validator,
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly gameAcquisitionRepository: GameAcquisitionRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(data: AcquireSectionGameListingCommandData): Promise<AcquireSectionGameListingCommandResult> {
		return this.unitOfWork.transactional(() => this.executeTransactional(data));
	}

	private async executeTransactional(data: AcquireSectionGameListingCommandData): Promise<AcquireSectionGameListingCommandResult> {
		const validationResult = await this.validator.validate(data);

		if (validationResult) {
			return AcquireSectionGameListingCommandResult.fail({ validationResult });
		}

		const sectionGameListing = await this.sectionGameListingRepository.findForLicenseIssuance(data.sectionGameListingId, true);
		const paymentAttempt = data.paymentAttempt;
		const paymentAttemptCreatedAt = paymentAttempt.createdAt;

		if (!sectionGameListing || !paymentAttemptCreatedAt
			|| !sectionGameListing.canBeAcquired(paymentAttemptCreatedAt, true)
			|| !isGameVersionSupported(sectionGameListing.gameVersion)
			|| paymentAttempt.sectionGameListing?.id !== sectionGameListing.id
			|| paymentAttempt.user.id !== data.userId
			|| paymentAttempt.language !== sectionGameListing.language
			|| paymentAttempt.courseType !== sectionGameListing.courseType
			|| (paymentAttempt.licenseDurationDays ?? null) !== (sectionGameListing.licenseDurationDays ?? null)
			|| paymentAttempt.licenseEndAt?.getTime() !== sectionGameListing.licenseEndAt?.getTime()
			|| paymentAttempt.customization?.id !== sectionGameListing.customization?.id) {
			return AcquireSectionGameListingCommandResult.sectionGameListingNotFoundFail();
		}

		const user = await this.userRepository.findOneBy({ id: data.userId });

		if (!user) {
			return AcquireSectionGameListingCommandResult.userNotFoundFail();
		}

		if (sectionGameListing.designatedPayor !== SectionGameListingDesignatedPayor.STUDENT) {
			return AcquireSectionGameListingCommandResult.sectionGameListingUnavailableFail();
		}

		if (paymentAttempt.customization
			&& (!paymentAttempt.customization.isPublished(paymentAttemptCreatedAt)
				|| paymentAttempt.customization.gameVersion.id !== sectionGameListing.gameVersion.id)) {
			return AcquireSectionGameListingCommandResult.sectionGameListingUnavailableFail();
		}

		const existingLicense = await this.gameLicenseRepository.findByUserAndSectionGameListing(
			user.id!,
			sectionGameListing.id!,
		);

		if (existingLicense) {
			return AcquireSectionGameListingCommandResult.sectionGameListingAlreadyAcquiredFail();
		}

		const customization = paymentAttempt.customization;
		const acquisitionPrice = paymentAttempt.price;
		if (!acquisitionPrice) {
			return AcquireSectionGameListingCommandResult.sectionGameListingUnavailableFail();
		}

		const now = new Date();
		if (paymentAttempt.licenseEndAt && paymentAttempt.licenseEndAt <= now) {
			return AcquireSectionGameListingCommandResult.fail({
				validationResult: ValidationResult.createFromErrorMessage('The fixed license expired before payment fulfillment'),
			});
		}
		let license = GameLicense.createForListing(
			paymentAttempt,
			{
				sectionGameListing: sectionGameListing,
				customization,
				courseType: data.paymentAttempt.courseType,
				gameVersion: sectionGameListing.gameVersion,
				language: data.paymentAttempt.language,
				user,
			},
			now,
		);
		license = await this.gameLicenseRepository.save(license);

		const acquisition = await this.gameAcquisitionRepository.save(GameAcquisition.create({
			sectionGameListing: sectionGameListing,
			license,
			mechanism: GameAcquisitionMechanism.USER_PAID,
			paymentAttempt: data.paymentAttempt,
			price: acquisitionPrice,
			user,
		}));

		return AcquireSectionGameListingCommandResult.success({ acquisition, sectionGameListing, license });
	}

}
