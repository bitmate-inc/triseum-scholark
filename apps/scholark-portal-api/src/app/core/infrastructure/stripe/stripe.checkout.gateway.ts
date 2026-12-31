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

	async getPaymentIntentStatus(id: string) {
		return (await this.stripe.paymentIntents.retrieve(id)).status;
	}

}
