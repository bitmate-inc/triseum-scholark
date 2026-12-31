import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { AcquirePublicListingCommand } from '../game/command/acquire.public.game.listing.command';
import { AcquireSectionGameListingCommand } from '../game/command/acquire.section.game.listing.command';
import { CreateGameCheckoutCommand } from '../game/command/create.game.checkout.command';
import { ExpireGamePaymentAttemptCommand } from '../game/command/expire.game.payment.attempt.command';
import { FulfillGamePaymentCommand } from '../game/command/fulfill.game.payment.command';
import { ProcessGamePaymentWebhookCommand } from '../game/command/process.game.payment.webhook.command';
import { ReconcileGamePaymentCommand } from '../game/command/reconcile.game.payment.command';
import { RedeemAcquisitionCodeCommand } from '../game/command/redeem.acquisition.code.command';
import { RevalidateGamePaymentAttemptCommand } from '../game/command/revalidate.game.payment.attempt.command';
import { GameModule } from '../game/game.module';
import { GetUserCheckoutStatusQuery } from '../game/query/get.user.checkout.status.query';
import { GetUserPaymentAttemptListQuery } from '../game/query/get.user.payment.attempt.list.query';

const providers = [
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
	imports: [EducationModule, GameModule],
	providers,
	exports: providers,
})
export class AcquisitionModule {}
