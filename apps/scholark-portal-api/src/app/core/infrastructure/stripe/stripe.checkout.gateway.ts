import { Inject, Injectable } from '@nestjs/common';
import Stripe from 'stripe';

@Injectable()
export class StripeCheckoutGateway {

	constructor(@Inject(Stripe) private readonly stripe: Stripe) {}

	createSession(params: Stripe.Checkout.SessionCreateParams, attemptId: string) {
		return this.stripe.checkout.sessions.create(params, { idempotencyKey: `scholark-checkout:${attemptId}` });
	}

	retrieveSession(sessionId: string) {
		return this.stripe.checkout.sessions.retrieve(sessionId);
	}

	async expireSession(sessionId: string) {
		try {
			return await this.stripe.checkout.sessions.expire(sessionId);
		} catch (error) {
			// Stripe rejects expiration if the customer completed checkout or the session expired first.
			if ((error as { statusCode?: number }).statusCode !== 400) throw error;
			return this.retrieveSession(sessionId);
		}
	}

	async getPaymentIntentStatus(id: string) {
		return (await this.stripe.paymentIntents.retrieve(id)).status;
	}

}
