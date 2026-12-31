import { randomUUID } from 'node:crypto';

import { LockMode } from '@mikro-orm/core';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { RedisClientType } from '@redis/client';
import {
	IsNotEmpty,
	IsString,
	IsUUID
} from 'class-validator';
import type Stripe from 'stripe';

import stripeConfig from '../../../../../config/stripe';
import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { CommandResult } from '../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { ValidationResult } from '../../../../../lib/validator/model/validation.result';
import { RedisClient } from '../../../infrastructure/redis/redis.module';
import { StripeCheckoutGateway } from '../../../infrastructure/stripe/stripe.checkout.gateway';
import { Validator } from '../../../infrastructure/validation/validator/validator';
import { ApplicationError } from '../../../shared/application.error';
import { getSectionListingAvailability } from '../../education/model/section.game.availability';
import { SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { getListingAvailability } from '../../game/model/listing.availability';
import { normalizeLanguageTag } from '../../game/model/public.game.listing.price.group.util';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { PublicGameListingRepository } from '../../game/repository/public.game.listing.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { isArchivedCheckout } from '../model/game.checkout.session';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';
import { ReconcileGamePaymentCommand } from './reconcile.game.payment.command';

const checkoutLockSeconds = 120;

export class CreateGameCheckoutCommandData extends StaticFactory {

	@IsUUID()
	userId!: string;

	@IsUUID()
	publicListingId!: string;

	@IsString()
	@IsNotEmpty()
	language!: string;

}

export class CreateSectionGameListingCheckoutCommandData extends StaticFactory {

	@IsUUID()
	userId!: string;

	@IsUUID()
	sectionGameListingId!: string;

}

export class CreateGameCheckoutCommandResult extends CommandResult {

	checkoutUrl?: string;
	checkoutSessionId?: string;

	static unavailableFail() {
		return this.fail({ validationResult: ValidationResult.createFromErrorMessage('Game is not available for acquisition') });
	}

	static alreadyAcquiredFail() {
		return this.fail({ validationResult: ValidationResult.createFromErrorMessage('Game is already acquired') });
	}

	static userNotFoundFail() {
		return this.fail({ validationResult: ValidationResult.createFromErrorMessage('User not found') });
	}

}

@Injectable()
export class CreateGameCheckoutCommand {

	constructor(
		private readonly validator: Validator,
		private readonly publicListingRepository: PublicGameListingRepository,
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly userRepository: UserEntityRepository,
		private readonly paymentAttemptRepository: GamePaymentAttemptRepository,
		private readonly sectionGameListingRepository: SectionGameListingRepository,
		private readonly checkout: StripeCheckoutGateway,
		@Inject(RedisClient()) private readonly redisClient: RedisClientType,
		@Inject(stripeConfig.KEY) private readonly config: ConfigType<typeof stripeConfig>,
		private readonly reconcileGamePaymentCommand: ReconcileGamePaymentCommand,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async createGameCheckout(data: CreateGameCheckoutCommandData): Promise<CreateGameCheckoutCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return CreateGameCheckoutCommandResult.fail({ validationResult });
		}

		return this.withCheckoutCreationLock(`scholark:checkout:${data.userId}:public:${data.publicListingId}:${normalizeLanguageTag(data.language)}`, async () => {
			const [publicListing, user] = await Promise.all([
				this.publicListingRepository.findForAcquisition(data.publicListingId, false, LockMode.PESSIMISTIC_WRITE),
				this.userRepository.findOneBy({ id: data.userId }),
			]);

			if (!publicListing || getListingAvailability(publicListing).state !== 'live') {
				return CreateGameCheckoutCommandResult.unavailableFail();
			}

			if (!user) {
				return CreateGameCheckoutCommandResult.userNotFoundFail();
			}

			const language = normalizeLanguageTag(data.language);
			const matchedPriceGroupList = publicListing.priceGroupList.getItems().filter((priceGroup) =>
				priceGroup.languageList.getItems().some((languageItem) => languageItem.language === language),
			);
			if (matchedPriceGroupList.length !== 1 || matchedPriceGroupList[0].price.minorUnitAmount <= 0) {
				return CreateGameCheckoutCommandResult.unavailableFail();
			}
			const priceGroup = matchedPriceGroupList[0];
			const courseType = 'standard';
			const activeLicense = await this.gameLicenseRepository.findActiveByUserAndConfiguration(
				data.userId,
				publicListing.gameVersion,
				language,
				courseType,
			);

			if (activeLicense) {
				return CreateGameCheckoutCommandResult.alreadyAcquiredFail();
			}

			const sessionData = { gameTitle: publicListing.gameVersion.game.title };
			const unresolvedAttempt = await this.paymentAttemptRepository.findUnresolvedByUserAndPublicListing(user.id!, publicListing.id!, language);

			if (unresolvedAttempt) {
				return { attempt: unresolvedAttempt, sessionData };
			}

			const attempt = GamePaymentAttempt.create({
				courseType,
				licenseDurationDays: 6 * 30,
				language,
				price: priceGroup.price,
				publicListingEndAtSnapshot: publicListing.endAt ?? null,
				publicListingEndAtSnapshotted: true,
				publicListing,
				publicListingPriceGroup: priceGroup,
				status: GamePaymentAttemptStatus.PENDING,
				user,
			});
			await this.paymentAttemptRepository.save(attempt);

			return { attempt, sessionData };
		});
	}

	async createSectionGameListingCheckout(data: CreateSectionGameListingCheckoutCommandData): Promise<CreateGameCheckoutCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return CreateGameCheckoutCommandResult.fail({ validationResult });
		}

		return this.withCheckoutCreationLock(`scholark:checkout:${data.userId}:section:${data.sectionGameListingId}`, async () => {
			const [sectionGameListing, user] = await Promise.all([
				this.sectionGameListingRepository.findForAcquisition(data.sectionGameListingId, LockMode.PESSIMISTIC_WRITE),
				this.userRepository.findOneBy({ id: data.userId }),
			]);

			if (!sectionGameListing || getSectionListingAvailability(sectionGameListing).state !== 'live') {
				return CreateGameCheckoutCommandResult.unavailableFail();
			}

			if (!user) {
				return CreateGameCheckoutCommandResult.userNotFoundFail();
			}

			const price = sectionGameListing.price;
			if (sectionGameListing.designatedPayor !== SectionGameListingDesignatedPayor.STUDENT || !price || price.minorUnitAmount <= 0
				|| (sectionGameListing.customization
					&& sectionGameListing.customization.gameVersion.id !== sectionGameListing.gameVersion.id)) {
				return CreateGameCheckoutCommandResult.unavailableFail();
			}

			const existingLicense = await this.gameLicenseRepository.findByUserAndSectionGameListing(
				user.id!,
				sectionGameListing.id!,
			);

			if (existingLicense) {
				return CreateGameCheckoutCommandResult.alreadyAcquiredFail();
			}

			const sessionData = {
				cancelUrl: `${this.config.portalUrl}/section/listing/${sectionGameListing.id}/acquire`,
				gameTitle: sectionGameListing.gameVersion.game.title,
				successUrl: `${this.config.portalUrl}/section/listing/${sectionGameListing.id}/acquire/success?checkout_session_id={CHECKOUT_SESSION_ID}`,
			};
			const unresolvedAttempt = await this.paymentAttemptRepository.findUnresolvedByUserAndSectionGameListing(user.id!, sectionGameListing.id!);

			if (unresolvedAttempt) {
				return { attempt: unresolvedAttempt, sessionData };
			}

			const attempt = GamePaymentAttempt.create({
				sectionGameListing,
				courseType: sectionGameListing.courseType,
				language: sectionGameListing.language,
				licenseDurationDays: sectionGameListing.licenseDurationDays,
				licenseEndAt: sectionGameListing.licenseEndAt,
				price,
				status: GamePaymentAttemptStatus.PENDING,
				user,
				customization: sectionGameListing.customization,
			});
			await this.paymentAttemptRepository.save(attempt);

			return { attempt, sessionData };
		});
	}

	private async withCheckoutCreationLock(
		key: string,
		prepare: () => Promise<CreateGameCheckoutCommandResult | PreparedCheckout>,
	): Promise<CreateGameCheckoutCommandResult> {
		const lockToken = randomUUID();
		const lock = await this.redisClient.set(key, lockToken, {
			condition: 'NX',
			expiration: { type: 'EX', value: checkoutLockSeconds },
		});
		if (lock !== 'OK') {
			throw new ApplicationError('rate_limited', 'Checkout is already starting. Please try again shortly.');
		}

		try {
			// A terminal session may be replaced once, after rechecking availability and ownership.
			for (let retry = 0; retry < 2; retry++) {
				const prepared = await this.unitOfWork.transactional(prepare);
				if (prepared instanceof CreateGameCheckoutCommandResult) return prepared;

				const result = await this.reconcileCheckout(prepared);
				if (result) return result;
			}
			return CreateGameCheckoutCommandResult.unavailableFail();
		} finally {
			await this.redisClient.eval(
				"if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
				{ arguments: [lockToken], keys: [key] },
			);
		}
	}

	private async reconcileCheckout({ attempt, sessionData }: PreparedCheckout): Promise<CreateGameCheckoutCommandResult | undefined> {
		if (attempt.status === GamePaymentAttemptStatus.RECONCILIATION_REQUIRED) {
			return CreateGameCheckoutCommandResult.fail({
				validationResult: ValidationResult.createFromErrorMessage('Payment requires review. Check Billing before starting another checkout.'),
			});
		}
		const existingSession = Boolean(attempt.stripeCheckoutSessionId);
		if (!existingSession && isArchivedCheckout(attempt)) {
			// A previous request may still be linking its Stripe session after a listing edit.
			if (!attempt.createdAt || Date.now() - attempt.createdAt.getTime() < checkoutLockSeconds * 1000) {
				return CreateGameCheckoutCommandResult.fail({
					validationResult: ValidationResult.createFromErrorMessage('An earlier checkout is still starting. Please try again shortly.'),
				});
			}
			await this.paymentAttemptRepository.markUnlinkedAttemptAsFailed(attempt.id!);
			return undefined;
		}
		const session = existingSession ? undefined : await this.createSession(attempt, sessionData);
		const result = await this.reconcileGamePaymentCommand.execute(attempt, `checkout-retry:${attempt.id}`, session);
		if (result.status === GamePaymentAttemptStatus.FULFILLED) {
			return CreateGameCheckoutCommandResult.success({
				checkoutSessionId: result.checkoutSessionId,
				checkoutUrl: attempt.publicListing ? this.billingUrl(attempt) : `${this.config.portalUrl}/library`,
			});
		}
		if (result.status === GamePaymentAttemptStatus.FAILED && existingSession) return undefined;
		if (result.checkoutUrl) {
			return CreateGameCheckoutCommandResult.success({
				checkoutSessionId: result.checkoutSessionId,
				checkoutUrl: result.checkoutUrl,
			});
		}
		return CreateGameCheckoutCommandResult.fail({
			validationResult: ValidationResult.createFromErrorMessage('Check Billing for the payment status before starting another checkout.'),
		});
	}

	private billingUrl(attempt: GamePaymentAttempt): string {
		return `${this.config.portalUrl}/billing?attemptId=${attempt.id}`;
	}

	private async createSession(attempt: GamePaymentAttempt, data: CheckoutSessionData): Promise<Stripe.Checkout.Session> {
		const listing = attempt.sectionGameListing ?? attempt.publicListing;
		const listingId = listing?.revisionOf ?? listing?.id;
		if (!listingId || attempt.price.minorUnitAmount <= 0) {
			throw new Error('Checkout requires a listing with a positive price');
		}

		try {
			return await this.checkout.createSession({
				cancel_url: data.cancelUrl ?? this.billingUrl(attempt),
				client_reference_id: attempt.user.id!,
				line_items: [{
					price_data: {
						currency: attempt.price.currency.toLowerCase(),
						product_data: { name: data.gameTitle },
						unit_amount: attempt.price.minorUnitAmount,
					},
					quantity: 1,
				}],
				metadata: {
					attemptId: attempt.id!,
					sectionGameListingId: attempt.sectionGameListing ? listingId : '',
					listingId,
					purchaseType: attempt.sectionGameListing ? 'section' : 'public',
					userId: attempt.user.id!,
				},
				mode: 'payment',
				success_url: data.successUrl ?? this.billingUrl(attempt),
			}, attempt.id!);
		} catch (error) {
			const statusCode = (error as { statusCode?: unknown }).statusCode;
			if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500 && statusCode !== 429 && statusCode !== 409) {
				await this.paymentAttemptRepository.markUnlinkedAttemptAsFailed(attempt.id!);
			}
			throw error;
		}
	}

}

type PreparedCheckout = {
	attempt: GamePaymentAttempt;
	sessionData: CheckoutSessionData;
};

type CheckoutSessionData = {
	cancelUrl?: string;
	gameTitle: string;
	successUrl?: string;
};
