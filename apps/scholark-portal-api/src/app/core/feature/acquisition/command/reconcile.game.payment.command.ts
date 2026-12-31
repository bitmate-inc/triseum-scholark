import { Injectable } from '@nestjs/common';
import type Stripe from 'stripe';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { StripeCheckoutGateway } from '../../../infrastructure/stripe/stripe.checkout.gateway';
import {
	assertCheckoutMatchesAttempt,
	checkoutPaymentIntentId,
	isArchivedCheckout,
	isCheckoutPaid
} from '../model/game.checkout.session';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';
import { FulfillGamePaymentCommand } from './fulfill.game.payment.command';

@Injectable()
export class ReconcileGamePaymentCommand {

	constructor(
		private readonly checkout: StripeCheckoutGateway,
		private readonly paymentAttemptRepository: GamePaymentAttemptRepository,
		private readonly fulfillGamePaymentCommand: FulfillGamePaymentCommand,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(attempt: GamePaymentAttempt, correlationId: string, createdSession?: Stripe.Checkout.Session) {
		const session = createdSession ?? await this.checkout.retrieveSession(attempt.stripeCheckoutSessionId!);
		const result = await this.reconcileSession(attempt, correlationId, session);
		if (!result.expire) return result;

		// Expiration can race a payment. Recheck the returned session before allowing replacement.
		const updatedSession = await this.checkout.expireSession(session.id);
		return this.reconcileSession(attempt, correlationId, updatedSession);
	}

	private async reconcileSession(attempt: GamePaymentAttempt, correlationId: string, session: Stripe.Checkout.Session) {
		assertCheckoutMatchesAttempt(session, attempt);
		if (isCheckoutPaid(session)) {
			const status = await this.fulfillGamePaymentCommand.execute(session, correlationId, 'revalidation');
			return { status, checkoutUrl: undefined, checkoutSessionId: session.id, expire: false };
		}

		// Finish remote reads before taking the attempt lock. A webhook may have won the race.
		const failed = await this.isTerminalFailure(session);
		return this.unitOfWork.transactional(async () => {
			const current = await this.paymentAttemptRepository.findByIdForUpdate(attempt.id!);
			if (!current) throw new Error('Payment attempt not found');
			assertCheckoutMatchesAttempt(session, current);
			if (current.status === GamePaymentAttemptStatus.PENDING) {
				if (failed || !current.stripeCheckoutSessionId) {
					current.stripeCheckoutSessionId = session.id;
					if (failed) current.status = GamePaymentAttemptStatus.FAILED;
					await this.paymentAttemptRepository.save(current);
				}
			}
			const archived = isArchivedCheckout(current);
			const open = current.status === GamePaymentAttemptStatus.PENDING && session.status === 'open';
			const checkoutUrl = open && !archived ? session.url ?? undefined : undefined;
			return { checkoutUrl, checkoutSessionId: session.id, status: current.status, expire: open && archived };
		});
	}

	private async isTerminalFailure(session: Stripe.Checkout.Session): Promise<boolean> {
		if (session.status === 'expired') return true;
		if (session.status !== 'complete') return false;
		const paymentIntentId = checkoutPaymentIntentId(session);
		if (!paymentIntentId) return true;
		const status = await this.checkout.getPaymentIntentStatus(paymentIntentId);
		return status === 'canceled' || status === 'requires_payment_method';
	}

}
