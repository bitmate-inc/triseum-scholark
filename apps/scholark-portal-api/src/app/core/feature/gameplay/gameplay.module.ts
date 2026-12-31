import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { SaveGameProgressCommand } from '../game/command/save.game.progress.command';
import { SaveGameStateCommand } from '../game/command/save.game.state.command';
import { GameModule } from '../game/game.module';
import { GamePlayEvent } from '../game/model/game.play.event.entity';
import { GameState } from '../game/model/game.state.entity';
import { GamePlayEventRepository } from '../game/repository/game.play.event.repository';
import { GameStateRepository } from '../game/repository/game.state.repository';

const providers = [
	SaveGameProgressCommand,
	SaveGameStateCommand,
	GamePlayEventRepository,
	GameStateRepository,
];

@Module({
	imports: [EducationModule, GameModule, MikroOrmModule.forFeature([GamePlayEvent, GameState])],
	providers,
	exports: providers,
})
export class GameplayModule {}
