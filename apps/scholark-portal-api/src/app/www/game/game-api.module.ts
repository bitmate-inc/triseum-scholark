import {
	Inject,
	MiddlewareConsumer,
	Module,
	NestModule,
	RequestMethod,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';

import gameProxyConfig from '../../../config/game-proxy';
import { GameModule } from '../../core/feature/game/game.module';
import { GameplayModule } from '../../core/feature/gameplay/gameplay.module';
import { GameApiController } from './game-api.controller';
import { GameContentProxyMiddleware } from './game-content-proxy.middleware';
import { GameInteractionService } from './game-interaction.service';
import { GameLaunchSessionService } from './game-launch-session.service';

@Module({
	imports: [GameModule, GameplayModule],
	controllers: [GameApiController],
	providers: [GameContentProxyMiddleware, GameInteractionService, GameLaunchSessionService],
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