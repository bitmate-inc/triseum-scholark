import { Global, Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import Stripe from 'stripe';

import stripeConfig from '../../../../config/stripe';
import { StripeCheckoutGateway } from './stripe.checkout.gateway';

export const StripeClient = () => Stripe;

@Global()
@Module({
	providers: [
		StripeCheckoutGateway,
		{
			provide: StripeClient(),
			inject: [stripeConfig.KEY],
			useFactory: (config: ConfigType<typeof stripeConfig>) => new Stripe(config.apiKey!),
		},
	],
	exports: [StripeClient(), StripeCheckoutGateway],
})
export class StripeModule {}