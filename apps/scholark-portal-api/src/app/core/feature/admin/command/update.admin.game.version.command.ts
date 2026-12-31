import { isDeepStrictEqual } from 'node:util';

import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import type { GameProgressEventMapping, GameProgressStructure } from '../../game/model/game.progress.structure';
import { validateGameProgressStructure } from '../../game/model/game.progress.structure';
import { GameVersion } from '../../game/model/game.version.entity';
import { GameVersionRepository } from '../../game/repository/game.version.repository';

export interface UpdateAdminGameVersionCommandData {
	expectedRevision?: number;
	description?: string;
	publishedAt?: Date | null;
	publisherVersion?: string;
	supportedUntil?: string | null;
	progressStructure?: GameProgressStructure | null;
	eventMappings?: GameProgressEventMapping[];
	runUrl?: string | null;
}

@Injectable()
export class UpdateAdminGameVersionCommand {

	constructor(
		private readonly gameVersionRepository: GameVersionRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(gameId: string, versionId: string, data: UpdateAdminGameVersionCommandData): Promise<GameVersion> {
		const fieldList = Object.keys(data).filter((field) => field !== 'expectedRevision' && data[field as keyof UpdateAdminGameVersionCommandData] !== undefined);
		if (fieldList.length === 0) {
			throw new BadRequestException('At least one game version field must be provided.');
		}

		return this.unitOfWork.transactional(async () => {
			const version = await this.gameVersionRepository.findOneBy({ id: versionId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE, relations: { runtimeHistory: true } });
			if (!version) {
				throw new NotFoundException('Game version not found for this game.');
			}
			if (data.expectedRevision !== undefined && data.expectedRevision !== version.editRevision) {
				throw new ConflictException('This record changed while you were editing. Reload it and try again.');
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

			const current = version.progressStructure;
			const historicalSchemaVersions = (version.runtimeHistory ?? []).map((entry) => entry.progressStructure?.schemaVersion ?? 0);
			const latestSchemaVersion = Math.max(current?.schemaVersion ?? 0, ...historicalSchemaVersions);
			const hasPublished = version.isPublished() || Boolean(version.runtimeHistory?.some(({ publishedAt }) => publishedAt && Date.parse(publishedAt) <= Date.now()));
			if (hasPublished && progressStructure && latestSchemaVersion && progressStructure.schemaVersion <= latestSchemaVersion
				&& (!current || progressStructure.schemaVersion !== current.schemaVersion
					|| !isDeepStrictEqual(
						current.sectionList.map(({ sectionIndex, metricList }) => [sectionIndex, metricList.map(({ key, pointsPossible }) => [key, pointsPossible])]),
						progressStructure.sectionList.map(({ sectionIndex, metricList }) => [sectionIndex, metricList.map(({ key, pointsPossible }) => [key, pointsPossible])]),
					))) {
				throw new BadRequestException('Increase the schema version when changing progress levels or metrics.');
			}

			const runUrl = data.runUrl === undefined ? version.runUrl : data.runUrl?.trim() || null;
			const publishedAt = data.publishedAt === undefined ? version.publishedAt : data.publishedAt;
			if (publishedAt && !runUrl) throw new BadRequestException('Provide a browser runtime before publishing.');

			version.runtimeHistory = [...version.runtimeHistory ?? [], {
				revision: version.editRevision, runUrl: version.runUrl, progressStructure: current,
				publisherVersion: version.publisherVersion,
				publishedAt: version.publishedAt?.toISOString(), effectiveUntil: new Date().toISOString(),
			}];
			version.editRevision += 1;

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
				version.runUrl = runUrl;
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
		});
	}

}