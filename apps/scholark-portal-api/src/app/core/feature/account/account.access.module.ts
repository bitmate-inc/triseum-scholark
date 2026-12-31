import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { PublisherFeatureModule } from '../publisher/publisher.module';
import { GetUserRolesQuery } from './query/get.user.roles.query';

@Module({
	imports: [GameModule, EducationModule, PublisherFeatureModule],
	providers: [GetUserRolesQuery],
	exports: [GetUserRolesQuery],
})
export class AccountAccessModule {}
