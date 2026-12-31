import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { GameAcquisitionEvent } from './model/game.acquisition.event.entity';
import { GameAcquisitionEventRepository } from './repository/game.acquisition.event.repository';

@Module({
	imports: [MikroOrmModule.forFeature([GameAcquisitionEvent])],
	providers: [GameAcquisitionEventRepository],
	exports: [GameAcquisitionEventRepository],
})
export class AcquisitionEventsModule {}
