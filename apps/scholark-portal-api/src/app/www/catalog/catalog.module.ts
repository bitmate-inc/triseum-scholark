import { Module } from '@nestjs/common';

import { CourseController } from './course.controller';
import { GameController } from './game.controller';
import { InstitutionController } from './institution.controller';
import { SectionController } from './section.controller';
import { SectionGameListingController } from './section-game-listing.controller';
import { StripeWebhookController } from './stripe.webhook.controller';

@Module({
	controllers: [
		GameController,
		InstitutionController,
		CourseController,
		SectionController,
		SectionGameListingController,
		StripeWebhookController,
	],
})
export class CatalogModule {}