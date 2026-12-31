import { Injectable, Logger } from '@nestjs/common';
import type Stripe from 'stripe';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import {
	GameAcquisitionEvent,
	GameAcquisitionEventActorType,
	GameAcquisitionEventType,
} from '../model/game.acquisition.event.entity';
import {
	assertCheckoutMatchesAttempt,
	checkoutPaymentIntentId,
	isCheckoutPaid
} from '../model/game.checkout.session';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { GameAcquisitionEventRepository } from '../repository/game.acquisition.event.repository';
import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';
import {
	AcquirePublicListingCommand,
	AcquirePublicListingCommandData,
	AcquirePublicListingCommandResult,
} from './acquire.public.game.listing.command';
import {
	AcquireSectionGameListingCommand,
	AcquireSectionGameListingCommandData,
	AcquireSectionGameListingCommandResult,
} from './acquire.section.game.listing.command';

export type GamePaymentFulfillmentSource = 'webhook' | 'revalidation';

@Injectable()
export class FulfillGamePaymentCommand {

	private readonly logger = new Logger(FulfillGamePaymentCommand.name);

	constructor(
		private readonly paymentAttemptRepository: GamePaymentAttemptRepository,
		private readonly acquisitionEventRepository: GameAcquisitionEventRepository,
		private readonly acquirePublicGameListingCommand: AcquirePublicListingCommand,
		private readonly acquireSectionGameListingCommand: AcquireSectionGameListingCommand,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(
		session: Stripe.Checkout.Session,
		correlationId: string,
		source: GamePaymentFulfillmentSource,
	): Promise<GamePaymentAttemptStatus> {
		if (!isCheckoutPaid(session)) {
			throw new Error('Stripe Checkout session is not paid');
		}

		let verifiedAttemptId: string | undefined;
		try {
			const status = await this.unitOfWork.transactional(async () => {
				const attemptId = session.metadata?.attemptId;
				await this.paymentAttemptRepository.lockListingForFulfillment(attemptId, session.id);
				const attempt = attemptId
					? await this.paymentAttemptRepository.findByIdForUpdate(attemptId)
					: await this.paymentAttemptRepository.findByCheckoutSessionIdForUpdate(session.id);

				if (!attempt) throw new Error('Payment attempt not found');
				assertCheckoutMatchesAttempt(session, attempt);
				if (attempt.status === GamePaymentAttemptStatus.FULFILLED) return attempt.status;

				verifiedAttemptId = attempt.id;
				return this.issueLicense(attempt, session, correlationId, source);
			});
			if (status === GamePaymentAttemptStatus.RECONCILIATION_REQUIRED) {
				this.logger.error(`Paid attempt ${verifiedAttemptId} requires reconciliation`);
			}
			return status;
		} catch (error) {
			if (verifiedAttemptId) {
				// The issuance transaction rolled back. Preserve the verified payment for support
				// and let the webhook retry transient failures.
				this.logger.error(`Failed to fulfill paid attempt ${verifiedAttemptId}`, error);
				await this.paymentAttemptRepository.recordFulfillmentFailure(
					verifiedAttemptId, session.id, checkoutPaymentIntentId(session),
				);
			}
			throw error;
		}
	}

	private async issueLicense(
		attempt: GamePaymentAttempt,
		session: Stripe.Checkout.Session,
		correlationId: string,
		source: GamePaymentFulfillmentSource,
	): Promise<GamePaymentAttemptStatus> {
		let result: AcquireSectionGameListingCommandResult | AcquirePublicListingCommandResult;

		if (attempt.sectionGameListing) {
			result = await this.acquireSectionGameListingCommand.execute(AcquireSectionGameListingCommandData.create({
				sectionGameListingId: attempt.sectionGameListing.id!,
				paymentAttempt: attempt,
				userId: attempt.user.id!,
			}));
		} else {
			if (!attempt.publicListing) {
				throw new Error('Public game listing not found for payment attempt');
			}
			result = await this.acquirePublicGameListingCommand.execute(AcquirePublicListingCommandData.create({
				publicListingId: attempt.publicListing.id!,
				paymentAttempt: attempt,
				userId: attempt.user.id!,
			}));
		}

		const paymentIntentId = checkoutPaymentIntentId(session);
		attempt.stripeCheckoutSessionId = session.id;
		attempt.stripePaymentIntentId = paymentIntentId;
		if (result.validationResult || !result.acquisition) {
			attempt.status = GamePaymentAttemptStatus.RECONCILIATION_REQUIRED;
			attempt.fulfillmentFailureMessage = result.validationResult?.errorMessage ?? 'Acquisition was not created';
			await this.paymentAttemptRepository.save(attempt);
			return attempt.status;
		}

		attempt.status = GamePaymentAttemptStatus.FULFILLED;
		attempt.fulfillmentFailureMessage = null;
		attempt.fulfilledAt = new Date();
		await this.paymentAttemptRepository.save(attempt);
		await this.acquisitionEventRepository.save(GameAcquisitionEvent.create({
			acquisition: result.acquisition,
			actorType: GameAcquisitionEventActorType.STRIPE,
			correlationId,
			eventType: GameAcquisitionEventType.PAYMENT_FULFILLED,
			metadata: {
				paymentAttemptId: attempt.id,
				source,
				stripeCheckoutSessionId: session.id,
				stripePaymentIntentId: paymentIntentId,
			},
			providerReference: session.id,
		}));
		return attempt.status;
	}

}
