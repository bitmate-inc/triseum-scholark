import { MikroOrmModule } from '@mikro-orm/nestjs';
import {
	Inject,
	MiddlewareConsumer,
	Module,
	NestModule,
	RequestMethod,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';

import gameProxyConfig from '../../../config/game-proxy';
import { SaveGameProgressCommand } from '../../core/feature/game/command/save.game.progress.command';
import { SaveGameStateCommand } from '../../core/feature/game/command/save.game.state.command';
import { GamePlayEvent } from '../../core/feature/game/model/game.play.event.entity';
import { GameState } from '../../core/feature/game/model/game.state.entity';
import { GamePlayEventRepository } from '../../core/feature/game/repository/game.play.event.repository';
import { GameStateRepository } from '../../core/feature/game/repository/game.state.repository';
import { GameApiController } from './game-api.controller';
import { GameContentProxyMiddleware } from './game-content-proxy.middleware';
import { GameInteractionService } from './game-interaction.service';
import { GameLaunchSessionService } from './game-launch-session.service';

@Module({
	controllers: [GameApiController],
	imports: [MikroOrmModule.forFeature([GamePlayEvent, GameState])],
	providers: [SaveGameStateCommand, SaveGameProgressCommand, GameStateRepository, GamePlayEventRepository, GameContentProxyMiddleware, GameInteractionService, GameLaunchSessionService],
})
export class GameApiModule implements NestModule {

	constructor(@Inject(gameProxyConfig.KEY) private readonly gameProxy: ConfigType<typeof gameProxyConfig>) {}

	configure(consumer: MiddlewareConsumer): void {
		if (!this.gameProxy.enabled) return;
		consumer.apply(GameContentProxyMiddleware).forRoutes({
			method: RequestMethod.ALL,
			path: 'api/v1/game/content/{*path}',
		});
	}

}