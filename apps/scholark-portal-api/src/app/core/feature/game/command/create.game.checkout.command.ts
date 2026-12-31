import { randomUUID } from 'node:crypto';

import { LockMode } from '@mikro-orm/core';
import {
	HttpException,
	HttpStatus,
	Inject,
	Injectable
} from '@nestjs/common';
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
import { StripeClient } from '../../../infrastructure/stripe/stripe.module';
import { Validator } from '../../../infrastructure/validation/validator/validator';
import type { Money } from '../../../shared/commerce/model/money.entity';
import { SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { isGameVersionSupported } from '../model/game.version.entity';
import { normalizeLanguageTag } from '../model/public.game.listing.price.group.util';
import { GameLicenseRepository } from '../repository/game.license.repository';
import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';
import { PublicGameListingRepository } from '../repository/public.game.listing.repository';
import { FulfillGamePaymentCommand } from './fulfill.game.payment.command';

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
		@Inject(StripeClient()) private readonly stripe: Stripe,
		@Inject(RedisClient()) private readonly redisClient: RedisClientType,
		@Inject(stripeConfig.KEY) private readonly config: ConfigType<typeof stripeConfig>,
		private readonly fulfillGamePaymentCommand: FulfillGamePaymentCommand,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async createGameCheckout(data: CreateGameCheckoutCommandData): Promise<CreateGameCheckoutCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return CreateGameCheckoutCommandResult.fail({ validationResult });
		}

		return this.withCheckoutCreationLock(`scholark:checkout:${data.userId}:public:${data.publicListingId}:${normalizeLanguageTag(data.language)}`, async () => {
			const preparedCheckout = await this.unitOfWork.transactional(async () => {
				const [publicListing, user] = await Promise.all([
					this.publicListingRepository.findForAcquisition(data.publicListingId, false, LockMode.PESSIMISTIC_WRITE),
					this.userRepository.findOneBy({ id: data.userId }),
				]);

				if (!publicListing || !publicListing.canBeAcquired()
					|| !publicListing.gameVersion.isPublished()
					|| !isGameVersionSupported(publicListing.gameVersion)
					|| !publicListing.gameVersion.game.isPublished()) {
					return CreateGameCheckoutCommandResult.unavailableFail();
				}

				if (!user) {
					return CreateGameCheckoutCommandResult.userNotFoundFail();
				}

				const language = normalizeLanguageTag(data.language);
				const matchedPriceGroupList = publicListing.priceGroupList.getItems().filter((priceGroup) =>
					priceGroup.languageList.getItems().some((languageItem) => languageItem.language === language),
				);
				if (matchedPriceGroupList.length !== 1) {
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

				const game = publicListing.gameVersion.game;
				const sessionData = {
					attemptType: 'public' as const,
					cancelUrl: `${this.config.portalUrl}/game/${game.slug}/acquire?listing=${publicListing.id}&language=${encodeURIComponent(language)}`,
					publicListing: { gameTitle: game.title, id: publicListing.id, price: priceGroup.price },
					successUrl: `${this.config.portalUrl}/game/${game.slug}/acquire/success?checkout_session_id={CHECKOUT_SESSION_ID}`,
					userId: user.id!,
				};
				const pendingAttempt = await this.paymentAttemptRepository.findPendingByUserAndPublicListing(user.id!, publicListing.id!, language);

				if (pendingAttempt) {
					const resumed = await this.resumePendingAttempt(pendingAttempt, sessionData);
					if (resumed) {
						return resumed;
					}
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

				return () => this.createSessionForAttempt(attempt, sessionData);
			});
			return typeof preparedCheckout === 'function' ? preparedCheckout() : preparedCheckout;
		});
	}

	async createSectionGameListingCheckout(data: CreateSectionGameListingCheckoutCommandData): Promise<CreateGameCheckoutCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return CreateGameCheckoutCommandResult.fail({ validationResult });
		}

		return this.withCheckoutCreationLock(`scholark:checkout:${data.userId}:section:${data.sectionGameListingId}`, async () => {
			const preparedCheckout = await this.unitOfWork.transactional(async () => {
				const [sectionGameListing, user] = await Promise.all([
					this.sectionGameListingRepository.findForAcquisition(data.sectionGameListingId, LockMode.PESSIMISTIC_WRITE),
					this.userRepository.findOneBy({ id: data.userId }),
				]);

				if (!sectionGameListing || !sectionGameListing.canBeAcquired() || !isGameVersionSupported(sectionGameListing.gameVersion)) {
					return CreateGameCheckoutCommandResult.unavailableFail();
				}

				if (!user) {
					return CreateGameCheckoutCommandResult.userNotFoundFail();
				}

				const price = sectionGameListing.price;
				if (sectionGameListing.designatedPayor !== SectionGameListingDesignatedPayor.STUDENT || !price
					|| (sectionGameListing.customization
						&& (!sectionGameListing.customization.isPublished()
							|| sectionGameListing.customization.gameVersion.id !== sectionGameListing.gameVersion.id))) {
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
					attemptType: 'section' as const,
					cancelUrl: `${this.config.portalUrl}/section/listing/${sectionGameListing.id}/acquire`,
					publicListing: { gameTitle: sectionGameListing.gameVersion.game.title, id: sectionGameListing.id, price },
					sectionGameListingId: sectionGameListing.id!,
					successUrl: `${this.config.portalUrl}/section/listing/${sectionGameListing.id}/acquire/success?checkout_session_id={CHECKOUT_SESSION_ID}`,
					userId: user.id!,
				};
				const pendingAttempt = await this.paymentAttemptRepository.findPendingByUserAndSectionGameListing(user.id!, sectionGameListing.id!);

				if (pendingAttempt) {
					const resumed = await this.resumePendingAttempt(pendingAttempt, sessionData);
					if (resumed) {
						return resumed;
					}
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

				return () => this.createSessionForAttempt(attempt, sessionData);
			});
			return typeof preparedCheckout === 'function' ? preparedCheckout() : preparedCheckout;
		});
	}

	private async withCheckoutCreationLock(
		key: string,
		createOrResume: () => Promise<CreateGameCheckoutCommandResult>,
	): Promise<CreateGameCheckoutCommandResult> {
		const lockToken = randomUUID();
		const lock = await this.redisClient.set(key, lockToken, {
			condition: 'NX',
			expiration: { type: 'EX', value: 120 },
		});
		if (lock !== 'OK') {
			throw new HttpException('Checkout is already starting. Please try again shortly.', HttpStatus.TOO_MANY_REQUESTS);
		}

		try {
			return await createOrResume();
		} finally {
			await this.redisClient.eval(
				"if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
				{ arguments: [lockToken], keys: [key] },
			);
		}
	}

	private async resumePendingAttempt(
		attempt: GamePaymentAttempt,
		sessionData: Omit<CheckoutSessionData, 'attemptId'>,
	): Promise<CreateGameCheckoutCommandResult | undefined> {
		if (!attempt.stripeCheckoutSessionId) {
			return this.createSessionForAttempt(attempt, sessionData);
		}

		const sessionId = attempt.stripeCheckoutSessionId;
		const session = await this.stripe.checkout.sessions.retrieve(sessionId);
		if (session.id !== sessionId) {
			throw new Error('Stripe Checkout session does not match the payment attempt');
		}
		this.assertSessionMatchesAttempt(session, attempt);

		if (session.payment_status === 'paid') {
			await this.fulfillGamePaymentCommand.execute(session, `checkout-retry:${attempt.id}`, 'revalidation');
			return CreateGameCheckoutCommandResult.success({
				checkoutSessionId: session.id,
				checkoutUrl: `${this.config.portalUrl}/library`,
			});
		}

		if (session.status === 'open' && session.url) {
			return CreateGameCheckoutCommandResult.success({ checkoutSessionId: session.id, checkoutUrl: session.url });
		}

		if (await this.isTerminalFailure(session)) {
			const markedFailed = await this.paymentAttemptRepository.markPendingAsFailed(attempt.id!, session.id);
			if (!markedFailed) {
				const latestAttempt = await this.paymentAttemptRepository.findById(attempt.id!);
				if (latestAttempt?.status === GamePaymentAttemptStatus.FULFILLED) {
					return CreateGameCheckoutCommandResult.success({
						checkoutSessionId: session.id,
						checkoutUrl: `${this.config.portalUrl}/library`,
					});
				}
				return CreateGameCheckoutCommandResult.fail({
					validationResult: ValidationResult.createFromErrorMessage('Checkout status changed. Check Billing before starting another checkout.'),
				});
			}
			return undefined;
		}

		return CreateGameCheckoutCommandResult.fail({
			validationResult: ValidationResult.createFromErrorMessage('Payment is still processing. Check Billing before starting another checkout.'),
		});
	}

	private async createSessionForAttempt(
		attempt: GamePaymentAttempt,
		sessionData: Omit<CheckoutSessionData, 'attemptId'>,
	): Promise<CreateGameCheckoutCommandResult> {
		let session: Stripe.Checkout.Session;
		try {
			session = await this.createSession({
				...sessionData,
				attemptId: attempt.id!,
				publicListing: { ...sessionData.publicListing, price: attempt.price },
			});
		} catch (error) {
			const statusCode = (error as { statusCode?: unknown }).statusCode;
			if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500 && statusCode !== 429) {
				await this.paymentAttemptRepository.markPendingAsFailed(attempt.id!);
			}
			throw error;
		}

		if (!session.url) {
			await this.paymentAttemptRepository.markPendingAsFailed(attempt.id!);
			return CreateGameCheckoutCommandResult.fail({
				validationResult: ValidationResult.createFromErrorMessage('Stripe did not return a Checkout URL'),
			});
		}

		attempt.stripeCheckoutSessionId = session.id;
		await this.paymentAttemptRepository.save(attempt);
		return CreateGameCheckoutCommandResult.success({ checkoutSessionId: session.id, checkoutUrl: session.url });
	}

	private assertSessionMatchesAttempt(session: Stripe.Checkout.Session, attempt: GamePaymentAttempt): void {
		const purchaseType = attempt.sectionGameListing ? 'section' : 'public';
		const metadata = session.metadata ?? {};
		const metadataMatchesAttempt =
			metadata.attemptId === attempt.id
			&& metadata.userId === attempt.user.id
			&& metadata.purchaseType === purchaseType
			&& metadata.listingId === (attempt.publicListing?.id ?? attempt.sectionGameListing?.id)
			&& metadata.sectionGameListingId === (attempt.sectionGameListing?.id ?? '')
			&& session.client_reference_id === attempt.user.id;
		if (!metadataMatchesAttempt) {
			throw new Error('Stripe Checkout metadata does not match the payment attempt');
		}
		if (session.amount_total !== attempt.price.minorUnitAmount
			|| session.currency !== attempt.price.currency.toLowerCase()) {
			throw new Error('Stripe Checkout amount does not match the payment attempt');
		}
	}

	private async isTerminalFailure(session: Stripe.Checkout.Session): Promise<boolean> {
		if (session.status === 'expired') {
			return true;
		}
		if (session.status !== 'complete') {
			return false;
		}
		const paymentIntentId = typeof session.payment_intent === 'string'
			? session.payment_intent
			: session.payment_intent?.id;
		if (!paymentIntentId) {
			return false;
		}
		const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
		return paymentIntent.status === 'canceled' || paymentIntent.status === 'requires_payment_method';
	}

	private createSession(data: {
		attemptType: 'public' | 'section';
		attemptId: string;
		cancelUrl: string;
		sectionGameListingId?: string;
		publicListing: CheckoutListing;
		successUrl: string;
		userId: string;
	}): Promise<Stripe.Checkout.Session> {
		return this.stripe.checkout.sessions.create({
			cancel_url: data.cancelUrl,
			client_reference_id: data.userId,
			line_items: [{
				price_data: {
					currency: data.publicListing.price.currency.toLowerCase(),
					product_data: { name: data.publicListing.gameTitle },
					unit_amount: data.publicListing.price.minorUnitAmount,
				},
				quantity: 1,
			}],
			metadata: {
				attemptId: data.attemptId,
				sectionGameListingId: data.sectionGameListingId ?? '',
				listingId: data.publicListing.id!,
				purchaseType: data.attemptType,
				userId: data.userId,
			},
			mode: 'payment',
			success_url: data.successUrl,
		}, { idempotencyKey: `scholark-checkout:${data.attemptId}` });
	}

}

type CheckoutSessionData = {
	attemptType: 'public' | 'section';
	attemptId: string;
	cancelUrl: string;
	sectionGameListingId?: string;
	publicListing: CheckoutListing;
	successUrl: string;
	userId: string;
};

type CheckoutListing = {
	id?: string;
	price: Money;
	gameTitle: string;
};