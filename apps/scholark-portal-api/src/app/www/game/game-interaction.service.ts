import { Injectable, PayloadTooLargeException } from '@nestjs/common';

import { SaveGameProgressCommand } from '../../core/feature/gameplay/command/save.game.progress.command';
import { SaveGameStateCommand } from '../../core/feature/gameplay/command/save.game.state.command';
import { GameStateRepository } from '../../core/feature/gameplay/repository/game.state.repository';
import type { GameProgressSnapshotDto, GameStateDto } from './game-interaction.dto';
import { GameLaunchSessionService } from './game-launch-session.service';

@Injectable()
export class GameInteractionService {

	constructor(
		private readonly stateRepository: GameStateRepository,
		private readonly gameLaunchSessionService: GameLaunchSessionService,
		private readonly saveGameProgressCommand: SaveGameProgressCommand,
		private readonly saveGameStateCommand: SaveGameStateCommand,
	) {}

	async getConfiguration(cookieHeader?: string) {
		const license = await this.gameLaunchSessionService.authorizeGameSession(cookieHeader);
		const customization = license.customization;

		return {
			customization: customization?.isPublished() ? customization.content : undefined,
			courseType: license.courseType,
			gameVersionId: license.gameVersion.id!,
			language: license.language,
			progressStructure: license.gameVersion.progressStructure,
			publisherVersion: license.gameVersion.publisherVersion,
		};
	}

	async saveProgress(cookieHeader: string | undefined, progressData: GameProgressSnapshotDto): Promise<{ updatedAt: Date; schemaVersion: number }> {
		const license = await this.gameLaunchSessionService.authorizeGameSession(cookieHeader);
		assertJsonSize(progressData, 256 * 1024, 'Game progress payload is too large');

		const updatedAt = await this.saveGameProgressCommand.execute(license, progressData);
		return { updatedAt, schemaVersion: progressData.schemaVersion };
	}

	async recordEvent(cookieHeader: string | undefined, eventData: {
		eventId: string;
		eventType: string;
		schemaVersion: number;
		payload: Record<string, unknown>;
		occurredAt: string;
	}): Promise<{ accepted: true; eventId: string }> {
		const license = await this.gameLaunchSessionService.authorizeGameSession(cookieHeader);
		assertJsonSize(eventData.payload, 256 * 1024, 'Game event payload is too large');

		const event = {
			...eventData,
			occurredAt: new Date(eventData.occurredAt),
		};
		await this.saveGameProgressCommand.recordEvent(license, event);
		return { accepted: true, eventId: eventData.eventId };
	}

	async getState(cookieHeader?: string) {
		const license = await this.gameLaunchSessionService.authorizeGameSession(cookieHeader);
		const gameState = await this.stateRepository.findOneBy({ gameLicense: license.id });

		return gameState ? {
			gameVersionId: gameState.gameVersion.id,
			savedAt: gameState.savedAt,
			schemaVersion: gameState.schemaVersion,
			state: gameState.content,
		} : {
			gameVersionId: license.gameVersion.id,
			savedAt: undefined,
			schemaVersion: undefined,
			state: null,
		};
	}

	async saveState(cookieHeader: string | undefined, stateData: GameStateDto): Promise<{ savedAt: Date; schemaVersion: number }> {
		const license = await this.gameLaunchSessionService.authorizeGameSession(cookieHeader);
		assertJsonSize(stateData.state, 1024 * 1024, 'Game state payload is too large');

		return this.saveGameStateCommand.execute(license, stateData);
	}

}

function assertJsonSize(value: object, maxByteLength: number, errorMessage: string): void {
	const serializedValue = JSON.stringify(value);
	if (serializedValue === undefined || Buffer.byteLength(serializedValue, 'utf8') > maxByteLength) {
		throw new PayloadTooLargeException(errorMessage);
	}
}