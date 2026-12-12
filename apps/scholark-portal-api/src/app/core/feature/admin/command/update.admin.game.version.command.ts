import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';

import type { GameProgressEventMapping, GameProgressStructure } from '../../game/model/game.progress.structure';
import { validateGameProgressStructure } from '../../game/model/game.progress.structure';
import { GameVersion } from '../../game/model/game.version.entity';
import { GameVersionRepository } from '../../game/repository/game.version.repository';

export interface UpdateAdminGameVersionCommandData {
	description?: string;
	publishedAt?: Date | null;
	publisherVersion?: string;
	supportedUntil?: string | null;
	progressStructure?: GameProgressStructure | null;
	eventMappings?: GameProgressEventMapping[];
	runUrl?: string;
}

@Injectable()
export class UpdateAdminGameVersionCommand {

	constructor(
		private readonly gameVersionRepository: GameVersionRepository,
	) {}

	async execute(gameId: string, versionId: string, data: UpdateAdminGameVersionCommandData): Promise<GameVersion> {
		const fieldList = Object.keys(data).filter((field) => data[field as keyof UpdateAdminGameVersionCommandData] !== undefined);
		if (fieldList.length === 0) {
			throw new BadRequestException('At least one game version field must be provided.');
		}

		const version = await this.gameVersionRepository.findOneBy({ id: versionId, game: gameId });
		if (!version) {
			throw new NotFoundException('Game version not found for this game.');
		}
		if (version.isPublished() && fieldList.some((field) => field !== 'supportedUntil' && field !== 'eventMappings')) {
			throw new ConflictException('Only the support end date and event mappings can be updated on published game versions.');
		}
		let progressStructure = data.progressStructure;
		if (data.eventMappings !== undefined) {
			const currentStructure = progressStructure === undefined ? version.progressStructure : progressStructure;
			if (!currentStructure) {
				throw new BadRequestException('Configure a progress structure before adding event mappings.');
			}
			progressStructure = { ...currentStructure, eventMappings: data.eventMappings };
		}
		const structureValidationError = progressStructure ? validateGameProgressStructure(progressStructure) : undefined;
		if (structureValidationError) {
			throw new BadRequestException(structureValidationError);
		}

		const publisherVersion = data.publisherVersion?.trim();
		if (publisherVersion && publisherVersion !== version.publisherVersion) {
			if (await this.gameVersionRepository.findOneBy({ game: gameId, publisherVersion })) {
				throw new ConflictException('This publisher version already exists for the game.');
			}
			version.publisherVersion = publisherVersion;
		}
		if (data.description !== undefined) {
			version.description = data.description.trim() || undefined;
		}
		if (data.runUrl !== undefined) {
			version.runUrl = data.runUrl.trim();
		}
		if (progressStructure !== undefined) {
			version.progressStructure = progressStructure ?? undefined;
		}
		if (data.publishedAt !== undefined) {
			version.publishedAt = data.publishedAt ?? undefined;
		}
		if (data.supportedUntil !== undefined) {
			version.supportedUntil = data.supportedUntil;
		}
		await this.gameVersionRepository.save(version);
		return version;
	}

}