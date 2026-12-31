import { Module } from '@nestjs/common';

import { PublisherFeatureModule } from '../../core/feature/publisher/publisher.module';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { PublisherAuthGuard } from './publisher.auth.guard';
import { PublisherController } from './publisher.controller';

@Module({
	imports: [PublisherFeatureModule],
	controllers: [PublisherController],
	providers: [PublisherAuthGuard, SessionAuthGuard],
})
export class PublisherModule {}