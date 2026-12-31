import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import type { GameLicense } from '../../game/model/game.license.entity';
import {
	type GameProgressEventMapping,
	type GameProgressStructure,
	getParentSectionIndex,
	POWER_SCORE_METRIC_KEY
} from '../../game/model/game.progress.structure';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import type { GamePlayEvent } from '../model/game.play.event.entity';
import { type GameProgressSnapshotContent } from '../model/game.progress.snapshot.entity';
import { GamePlayEventRepository } from '../repository/game.play.event.repository';
import { GameProgressSnapshotRepository } from '../repository/game.progress.snapshot.repository';

@Injectable()
export class SaveGameProgressCommand {

	constructor(
		private readonly progressRepository: GameProgressSnapshotRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly licenseRepository: GameLicenseRepository,
		private readonly eventRepository: GamePlayEventRepository,
	) {}

	async recordEvent(
		license: GameLicense,
		event: Pick<GamePlayEvent, 'eventId' | 'eventType' | 'schemaVersion' | 'occurredAt' | 'payload'>,
	): Promise<void> {
		const structure = license.gameVersion.progressStructure;
		const mappingList = structure?.eventMappings?.filter((mapping) => mapping.eventType === event.eventType
			&& mapping.eventSchemaVersion === event.schemaVersion
			&& (!mapping.sectionPath || readPayloadPath(event.payload, mapping.sectionPath) === mapping.sectionIndex)
			&& (!mapping.matchPath || readPayloadPath(event.payload, mapping.matchPath) === mapping.matchValue));
		const record = () => this.eventRepository.record({ ...event, gameLicense: license, gameVersion: license.gameVersion });
		if (!structure || !mappingList?.length) {
			await record();
			return;
		}

		await this.unitOfWork.transactional(async () => {
			await this.lockActiveLicense(license);
			if (await this.eventRepository.findOneBy({ gameLicense: license.id, eventId: event.eventId })) return;
			await record();
			const previous = await this.progressRepository.findOneBy({ gameLicense: license.id });
			if (previous && previous.schemaVersion > structure.schemaVersion) return;
			const content = previous?.schemaVersion === structure.schemaVersion ? previous.content : {};
			const sectionByIndex = new Map((content.sectionList ?? []).map((section) => [section.sectionIndex, section]));
			let changed = false;
			for (const mapping of mappingList) {
				const current = sectionByIndex.get(mapping.sectionIndex);
				const metrics = { ...current?.metrics };
				const definition = structure.sectionList.find((section) => section.sectionIndex === mapping.sectionIndex);
				let applied = Boolean(mapping.complete && !current?.completed);
				for (const metric of mapping.metrics ?? []) {
					const rawValue = readPayloadPath(event.payload, metric.path);
					const limit = definition?.metricList.find(({ key }) => key === metric.key)?.pointsPossible;
					if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)
						|| (limit !== undefined && (rawValue < 0 || rawValue > limit))) continue;
					const previousValue = Object.hasOwn(metrics, metric.key) ? metrics[metric.key] : undefined;
					const value = metric.aggregate === 'maximum' && previousValue != null
						? Math.max(previousValue, rawValue) : rawValue;
					if (previousValue !== value) {
						Object.defineProperty(metrics, metric.key, { value, enumerable: true, configurable: true, writable: true });
						applied = true;
					}
				}
				if (!applied) continue;
				changed = true;
				sectionByIndex.set(mapping.sectionIndex, {
					...current, sectionIndex: mapping.sectionIndex, metrics,
					...(mapping.complete && { completed: true, completionPercent: 100 }),
				});
			}
			if (changed) {
				await this.progressRepository.replace({
					content: withMappedCompletion({ ...content, sectionList: [...sectionByIndex.values()] }, structure),
					gameLicense: license,
					schemaVersion: structure.schemaVersion,
					updatedAt: new Date(),
				});
			}
		});
	}

	private async lockActiveLicense(license: GameLicense): Promise<Date> {
		if (license.sectionGameListing) {
			await this.listingRepository.findOneBy(
				{ id: license.sectionGameListing.id },
				{ lockMode: LockMode.PESSIMISTIC_READ },
			);
		}
		const lockedLicense = await this.licenseRepository.findOneBy(
			{ id: license.id },
			{ lockMode: LockMode.PESSIMISTIC_WRITE },
		);
		const now = new Date();
		if (!lockedLicense?.isActive(now)) {
			throw new ApplicationError('license_unavailable', 'Game license is unavailable');
		}
		return now;
	}

	async execute(license: GameLicense, progressData: GameProgressSnapshotContent & { schemaVersion: number }): Promise<Date> {
		assertValidProgressData(progressData, license.gameVersion.progressStructure);
		let content: GameProgressSnapshotContent = {
			summary: progressData.summary,
			sectionList: progressData.sectionList,
		};

		return this.unitOfWork.transactional(async () => {
			const updatedAt = await this.lockActiveLicense(license);
			const structure = license.gameVersion.progressStructure;
			const mappingList = structure?.eventMappings;
			const powerScoreSectionIndexSet = new Set(structure?.sectionList
				.filter((section) => section.metricList.some((metric) => metric.key === POWER_SCORE_METRIC_KEY))
				.map((section) => section.sectionIndex));
			const previous = await this.progressRepository.findOneBy({ gameLicense: license.id });
			if (previous && previous.schemaVersion > progressData.schemaVersion) {
				throw new ApplicationError('conflict', 'A newer progress schema is already saved for this license.');
			}
			const previousContent = previous?.schemaVersion === progressData.schemaVersion ? previous.content : undefined;
			if (previousContent && powerScoreSectionIndexSet.size) {
				content = preserveWonLevels(previousContent, content, powerScoreSectionIndexSet);
			}
			if (structure && mappingList?.length) {
				const merged = preserveMappedProgress(previousContent ?? {}, content, mappingList);
				content = withMappedCompletion(merged, structure);
			}
			await this.progressRepository.replace({
				content,
				gameLicense: license,
				schemaVersion: progressData.schemaVersion,
				updatedAt,
			});
			return updatedAt;
		});
	}

}

function withMappedCompletion(content: GameProgressSnapshotContent, structure: GameProgressStructure): GameProgressSnapshotContent {
	if (!structure.eventMappings?.some((mapping) => mapping.complete)) return content;

	// Derive the whole-game result from the final merged sections, including snapshot-owned wins.
	const topLevelList = structure.sectionList.filter(({ sectionIndex }) => getParentSectionIndex(sectionIndex) === undefined);
	const wonIndexSet = new Set(content.sectionList?.filter(({ completed }) => completed).map(({ sectionIndex }) => sectionIndex));
	const wonCount = topLevelList.filter(({ sectionIndex }) => wonIndexSet.has(sectionIndex)).length;
	return {
		...content,
		summary: {
			...content.summary,
			completionPercent: 100 * wonCount / topLevelList.length,
			completed: wonCount === topLevelList.length,
		},
	};
}

function preserveWonLevels(
	previous: GameProgressSnapshotContent,
	incoming: GameProgressSnapshotContent,
	powerScoreSectionIndexSet: Set<string>,
): GameProgressSnapshotContent {
	const sectionByIndex = new Map((incoming.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	for (const won of previous.sectionList ?? []) {
		if (!powerScoreSectionIndexSet.has(won.sectionIndex) || won.completed !== true) {
			continue;
		}
		const next = sectionByIndex.get(won.sectionIndex);
		const previousScore = won.metrics?.[POWER_SCORE_METRIC_KEY];
		const nextScore = next?.metrics?.[POWER_SCORE_METRIC_KEY];
		if (next?.completed !== true || (previousScore != null && (nextScore == null || previousScore >= nextScore))) {
			sectionByIndex.set(won.sectionIndex, {
				...next,
				sectionIndex: won.sectionIndex,
				completed: true,
				...(won.completionPercent != null && { completionPercent: won.completionPercent }),
				metrics: { ...next?.metrics, ...(previousScore != null && { [POWER_SCORE_METRIC_KEY]: previousScore }) },
			});
		}
	}
	return { ...incoming, sectionList: [...sectionByIndex.values()].sort((first, second) => first.sectionIndex.localeCompare(second.sectionIndex)) };
}


function readPayloadPath(payload: Record<string, unknown>, path: string): unknown {
	let value: unknown = payload;
	for (const key of path.split('.')) {
		if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) return undefined;
		value = (value as Record<string, unknown>)[key];
	}
	return value;
}


function preserveMappedProgress(
	previous: GameProgressSnapshotContent,
	incoming: GameProgressSnapshotContent,
	mappingList: GameProgressEventMapping[],
): GameProgressSnapshotContent {
	const previousByIndex = new Map((previous.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	const sectionByIndex = new Map((incoming.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	for (const mapping of mappingList) {
		const previousSection = previousByIndex.get(mapping.sectionIndex);
		const section = { ...sectionByIndex.get(mapping.sectionIndex) };
		const metrics = { ...section?.metrics };
		for (const metric of mapping.metrics ?? []) {
			// Event mappings own their targets even before the first matching event.
			delete metrics[metric.key];
			const priorValue = previousSection?.metrics?.[metric.key];
			if (typeof priorValue === 'number') {
				Object.defineProperty(metrics, metric.key, { value: priorValue, enumerable: true, configurable: true, writable: true });
			}
		}
		if (mapping.complete && previousSection?.completed !== true) {
			delete section.completed;
			delete section.completionPercent;
		}
		const won = mapping.complete && previousSection?.completed === true;
		if (sectionByIndex.has(mapping.sectionIndex) || won || Object.keys(metrics).length) {
			sectionByIndex.set(mapping.sectionIndex, {
				...section, sectionIndex: mapping.sectionIndex, metrics,
				...(won && { completed: true, completionPercent: 100 }),
			});
		}
	}
	return { ...incoming, sectionList: [...sectionByIndex.values()] };
}

function assertValidProgressData(
	progressData: GameProgressSnapshotContent & { schemaVersion: number },
	progressStructure?: GameProgressStructure,
): void {
	assertNumericMetricMap(progressData.summary?.metrics);

	const sectionList = progressData.sectionList ?? [];
	if (progressStructure && progressData.schemaVersion !== progressStructure.schemaVersion) {
		throw new ApplicationError('invalid_input', 'Game progress schema version does not match the GameVersion structure.');
	}
	if (sectionList.length > 0 && !progressStructure) {
		throw new ApplicationError('invalid_input', 'Game progress structure is not configured for this GameVersion.');
	}

	const sectionDefinitionByIndex = new Map(
		(progressStructure?.sectionList ?? []).map((sectionDefinition) => [sectionDefinition.sectionIndex, sectionDefinition]),
	);
	const sectionIndexSet = new Set<string>();
	for (const section of sectionList) {
		if (sectionIndexSet.has(section.sectionIndex)) {
			throw new ApplicationError('invalid_input', 'Game progress section indices must be unique');
		}

		assertNumericMetricMap(section.metrics);
		const sectionDefinition = sectionDefinitionByIndex.get(section.sectionIndex);
		if (!sectionDefinition) {
			throw new ApplicationError('invalid_input', `Unknown GameVersion section index: ${section.sectionIndex}.`);
		}
		const metricByKey = new Map(sectionDefinition.metricList.map((metric) => [metric.key, metric]));
		for (const [metricKey, value] of Object.entries(section.metrics ?? {})) {
			const metric = metricByKey.get(metricKey);
			if (!metric) {
				throw new ApplicationError('invalid_input', `Unknown metric ${metricKey} for section ${section.sectionIndex}.`);
			}
			if (metricKey === POWER_SCORE_METRIC_KEY && value != null && section.completed !== true) {
				throw new ApplicationError('invalid_input', 'Power score requires a won level.');
			}
			if (value != null && metric.pointsPossible !== undefined && (value < 0 || value > metric.pointsPossible)) {
				throw new ApplicationError('invalid_input', `Metric ${metricKey} must be between zero and ${metric.pointsPossible}.`);
			}
		}
		sectionIndexSet.add(section.sectionIndex);
	}
}

function assertNumericMetricMap(metrics: Record<string, number | null> | null | undefined): void {
	if (metrics == null) {
		return;
	}

	for (const [key, value] of Object.entries(metrics)) {
		if (key.trim().length === 0 || key.length > 200 || (value !== null && (typeof value !== 'number' || !Number.isFinite(value)))) {
			throw new ApplicationError('invalid_input', 'Game progress metrics must have valid names and finite numeric values');
		}
	}
}
