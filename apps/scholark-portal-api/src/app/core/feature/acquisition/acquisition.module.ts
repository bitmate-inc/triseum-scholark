import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { AcquisitionEventsModule } from './acquisition.events.module';
import { AcquirePublicListingCommand } from './command/acquire.public.game.listing.command';
import { AcquireSectionGameListingCommand } from './command/acquire.section.game.listing.command';
import { CreateGameCheckoutCommand } from './command/create.game.checkout.command';
import { ExpireGamePaymentAttemptCommand } from './command/expire.game.payment.attempt.command';
import { FulfillGamePaymentCommand } from './command/fulfill.game.payment.command';
import { ProcessGamePaymentWebhookCommand } from './command/process.game.payment.webhook.command';
import { ReconcileGamePaymentCommand } from './command/reconcile.game.payment.command';
import { RedeemAcquisitionCodeCommand } from './command/redeem.acquisition.code.command';
import { RevalidateGamePaymentAttemptCommand } from './command/revalidate.game.payment.attempt.command';
import { GameAcquisition } from './model/game.acquisition.entity';
import { GamePaymentAttempt } from './model/game.payment.attempt.entity';
import { StripeWebhookEvent } from './model/stripe.webhook.event.entity';
import { GetUserCheckoutStatusQuery } from './query/get.user.checkout.status.query';
import { GetUserPaymentAttemptListQuery } from './query/get.user.payment.attempt.list.query';
import { GameAcquisitionRepository } from './repository/game.acquisition.repository';
import { GamePaymentAttemptRepository } from './repository/game.payment.attempt.repository';
import { StripeWebhookEventRepository } from './repository/stripe.webhook.event.repository';

const providers = [
	GameAcquisitionRepository,
	GamePaymentAttemptRepository,
	StripeWebhookEventRepository,

	AcquirePublicListingCommand,
	CreateGameCheckoutCommand,
	ExpireGamePaymentAttemptCommand,
	FulfillGamePaymentCommand,
	ProcessGamePaymentWebhookCommand,
	RevalidateGamePaymentAttemptCommand,
	AcquireSectionGameListingCommand,
	RedeemAcquisitionCodeCommand,
	ReconcileGamePaymentCommand,
	GetUserPaymentAttemptListQuery,
	GetUserCheckoutStatusQuery,
];

@Module({
	imports: [AcquisitionEventsModule, MikroOrmModule.forFeature([GameAcquisition, GamePaymentAttempt, StripeWebhookEvent]), EducationModule, GameModule],
	providers,
	exports: providers,
})
export class AcquisitionModule {}
