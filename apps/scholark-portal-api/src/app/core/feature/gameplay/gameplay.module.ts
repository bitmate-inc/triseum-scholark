import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { SaveGameProgressCommand } from './command/save.game.progress.command';
import { SaveGameStateCommand } from './command/save.game.state.command';
import { GamePlayEvent } from './model/game.play.event.entity';
import { GameProgressSnapshot } from './model/game.progress.snapshot.entity';
import { GameState } from './model/game.state.entity';
import { GamePlayEventRepository } from './repository/game.play.event.repository';
import { GameProgressSnapshotRepository } from './repository/game.progress.snapshot.repository';
import { GameStateRepository } from './repository/game.state.repository';

const providers = [
	GamePlayEventRepository,
	GameProgressSnapshotRepository,
	GameStateRepository,

	SaveGameProgressCommand,
	SaveGameStateCommand,
];

@Module({
	imports: [EducationModule, GameModule, MikroOrmModule.forFeature([GameProgressSnapshot, GamePlayEvent, GameState])],
	providers,
	exports: providers,
})
export class GameplayModule {}
