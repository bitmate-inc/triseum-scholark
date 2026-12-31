import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { AcceptGameAgreementCommand } from './command/accept.game.agreement.command';
import { AssignGameAgreementCommand } from './command/assign.game.agreement.command';
import { CreateGameLaunchTicketCommand } from './command/create.game.launch.ticket.command';
import { SaveGameAgreementCommand } from './command/save.game.agreement.command';
import { SaveGameResourceCommand } from './command/save.game.resource.command';
import { GameAcquisition } from './model/game.acquisition.entity';
import { GameAcquisitionEvent } from './model/game.acquisition.event.entity';
import { GameCustomization } from './model/game.customization.entity';
import { Game } from './model/game.entity';
import { GameLicense } from './model/game.license.entity';
import { GameLicensePowerScore } from './model/game.license.power.score.entity';
import { GamePaymentAttempt } from './model/game.payment.attempt.entity';
import { GameProgressSnapshot } from './model/game.progress.snapshot.entity';
import { GameTaxonomyTerm } from './model/game.taxonomy.term.entity';
import { GameVersion } from './model/game.version.entity';
import { PublicGameListing } from './model/public.game.listing.entity';
import { PublicGameListingPriceGroup } from './model/public.game.listing.price.group.entity';
import { PublicGameListingPriceGroupLanguage } from './model/public.game.listing.price.group.language.entity';
import { StripeWebhookEvent } from './model/stripe.webhook.event.entity';
import { GetGameAgreementQuery } from './query/get.game.agreement.query';
import { GetGameListQuery } from './query/get.game.list.query';
import { GetGameResourceListQuery } from './query/get.game.resource.list.query';
import { GameAcquisitionEventRepository } from './repository/game.acquisition.event.repository';
import { GameAcquisitionRepository } from './repository/game.acquisition.repository';
import { GameCustomizationRepository } from './repository/game.customization.repository';
import { GameLicenseRepository } from './repository/game.license.repository';
import { GamePaymentAttemptRepository } from './repository/game.payment.attempt.repository';
import { GameProgressSnapshotRepository } from './repository/game.progress.snapshot.repository';
import { GameRepository } from './repository/game.repository';
import { GameVersionRepository } from './repository/game.version.repository';
import { PublicGameListingPriceGroupLanguageRepository } from './repository/public.game.listing.price.group.language.repository';
import { PublicGameListingPriceGroupRepository } from './repository/public.game.listing.price.group.repository';
import { PublicGameListingRepository } from './repository/public.game.listing.repository';
import { StripeWebhookEventRepository } from './repository/stripe.webhook.event.repository';
@Module({
	exports: [
		AcceptGameAgreementCommand,
		AssignGameAgreementCommand,
		SaveGameAgreementCommand,
		SaveGameResourceCommand,
		GetGameAgreementQuery,
		GetGameResourceListQuery,
		GameProgressSnapshotRepository,
		GameLicenseRepository,
		GameCustomizationRepository,
		GameRepository,
		GameVersionRepository,
		PublicGameListingRepository,
		PublicGameListingPriceGroupRepository,
		PublicGameListingPriceGroupLanguageRepository,
		GameAcquisitionRepository,
		GameAcquisitionEventRepository,
		GamePaymentAttemptRepository,
		StripeWebhookEventRepository,
		MikroOrmModule,
		GetGameListQuery,
		CreateGameLaunchTicketCommand,
	],
	imports: [
		MikroOrmModule.forFeature([
			Game,
			GameAcquisition,
			GameAcquisitionEvent,
			GameCustomization,
			GamePaymentAttempt,
			GameProgressSnapshot,
			StripeWebhookEvent,
			GameLicense,
			GameLicensePowerScore,
			PublicGameListing,
			PublicGameListingPriceGroup,
			PublicGameListingPriceGroupLanguage,
			GameTaxonomyTerm,
			GameVersion,
		]),
		TaxonomyModule,
	],
	providers: [
		AcceptGameAgreementCommand,
		AssignGameAgreementCommand,
		SaveGameAgreementCommand,
		SaveGameResourceCommand,
		GetGameAgreementQuery,
		GetGameResourceListQuery,
		GameProgressSnapshotRepository,
		GameLicenseRepository,
		GameCustomizationRepository,
		GameRepository,
		GameVersionRepository,
		PublicGameListingRepository,
		PublicGameListingPriceGroupRepository,
		PublicGameListingPriceGroupLanguageRepository,
		GameAcquisitionRepository,
		GameAcquisitionEventRepository,
		GamePaymentAttemptRepository,
		StripeWebhookEventRepository,
		GetGameListQuery,
		CreateGameLaunchTicketCommand,
	],
})
export class GameModule {}
