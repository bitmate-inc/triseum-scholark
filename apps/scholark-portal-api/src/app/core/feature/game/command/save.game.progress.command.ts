import { LockMode } from '@mikro-orm/core';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import type { GameLicense } from '../model/game.license.entity';
import type { GamePlayEvent } from '../model/game.play.event.entity';
import { type GameProgressSnapshotContent } from '../model/game.progress.snapshot.entity';
import { type GameProgressEventMapping, POWER_SCORE_METRIC_KEY } from '../model/game.progress.structure';
import { GameLicenseRepository } from '../repository/game.license.repository';
import type { GamePlayEventRepository } from '../repository/game.play.event.repository';
import { GameProgressSnapshotRepository } from '../repository/game.progress.snapshot.repository';

@Injectable()
export class SaveGameProgressCommand {

	constructor(
		private readonly progressRepository: GameProgressSnapshotRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly licenseRepository: GameLicenseRepository,
	) {}

	async recordMappedEvent(
		license: GameLicense,
		event: Pick<GamePlayEvent, 'eventId' | 'eventType' | 'schemaVersion' | 'occurredAt' | 'payload'>,
		eventRepository: GamePlayEventRepository,
	): Promise<void> {
		const structure = license.gameVersion.progressStructure;
		const mappings = structure?.eventMappings?.filter((mapping) => mapping.eventType === event.eventType
			&& mapping.eventSchemaVersion === event.schemaVersion
			&& (!mapping.sectionPath || readPayloadPath(event.payload, mapping.sectionPath) === mapping.sectionIndex)
			&& (!mapping.matchPath || readPayloadPath(event.payload, mapping.matchPath) === mapping.matchValue));
		const record = () => eventRepository.record({ ...event, gameLicense: license, gameVersion: license.gameVersion });
		if (!structure || !mappings?.length) {
			await record();
			return;
		}

		await this.unitOfWork.transactional(async () => {
			await this.lockActiveLicense(license);
			if (await eventRepository.findOneBy({ gameLicense: license.id, eventId: event.eventId })) return;
			await record();
			const previous = await this.progressRepository.findOneBy({ gameLicense: license.id });
			if (previous && previous.schemaVersion > structure.schemaVersion) return;
			const content = previous?.schemaVersion === structure.schemaVersion ? previous.content : {};
			const sections = new Map((content.sectionList ?? []).map((section) => [section.sectionIndex, section]));
			let changed = false;
			for (const mapping of mappings) {
				const current = sections.get(mapping.sectionIndex);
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
				sections.set(mapping.sectionIndex, {
					...current, sectionIndex: mapping.sectionIndex, metrics,
					...(mapping.complete && { completed: true, completionPercent: 100 }),
				});
			}
			if (changed) {
				await this.progressRepository.replace({
					content: { ...content, sectionList: [...sections.values()] },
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
			throw new UnauthorizedException('Game license is unavailable');
		}
		return now;
	}

	async execute(license: GameLicense, progressData: GameProgressSnapshotContent & { schemaVersion: number }): Promise<Date> {
		let content: GameProgressSnapshotContent = {
			summary: progressData.summary,
			sectionList: progressData.sectionList,
		};

		return this.unitOfWork.transactional(async () => {
			const updatedAt = await this.lockActiveLicense(license);
			const structure = license.gameVersion.progressStructure;
			const mappings = structure?.eventMappings;
			const powerScoreSectionIndices = new Set(structure?.sectionList
				.filter((section) => section.metricList.some((metric) => metric.key === POWER_SCORE_METRIC_KEY))
				.map((section) => section.sectionIndex));
			const previous = await this.progressRepository.findOneBy({ gameLicense: license.id });
			if (previous?.schemaVersion && previous.schemaVersion > progressData.schemaVersion) return previous.updatedAt ?? updatedAt;
			if (powerScoreSectionIndices.size || mappings?.length) {
				if (previous?.schemaVersion === progressData.schemaVersion) {
					content = mappings?.length
						? preserveMappedProgress(previous.content, content, mappings)
						: preserveWonLevels(previous.content, content, powerScoreSectionIndices);
				}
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

function preserveWonLevels(
	previous: GameProgressSnapshotContent,
	incoming: GameProgressSnapshotContent,
	powerScoreSectionIndices: Set<string>,
): GameProgressSnapshotContent {
	const sectionByIndex = new Map((incoming.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	for (const won of previous.sectionList ?? []) {
		if (!powerScoreSectionIndices.has(won.sectionIndex) || won.completed !== true) {
			continue;
		}
		const next = sectionByIndex.get(won.sectionIndex);
		const previousScore = won.metrics?.[POWER_SCORE_METRIC_KEY];
		const nextScore = next?.metrics?.[POWER_SCORE_METRIC_KEY];
		if (next?.completed !== true || (previousScore != null && (nextScore == null || previousScore >= nextScore))) {
			sectionByIndex.set(won.sectionIndex, won);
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
	mappings: GameProgressEventMapping[],
): GameProgressSnapshotContent {
	const previousByIndex = new Map((previous.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	const sections = new Map((incoming.sectionList ?? []).map((section) => [section.sectionIndex, section]));
	for (const mapping of mappings) {
		const previousSection = previousByIndex.get(mapping.sectionIndex);
		if (!previousSection) continue;
		const section = sections.get(mapping.sectionIndex);
		const metrics = { ...section?.metrics };
		for (const metric of mapping.metrics ?? []) {
			const priorValue = previousSection.metrics?.[metric.key];
			if (typeof priorValue === 'number') {
				Object.defineProperty(metrics, metric.key, { value: priorValue, enumerable: true, configurable: true, writable: true });
			}
		}
		sections.set(mapping.sectionIndex, {
			...section, sectionIndex: mapping.sectionIndex, metrics,
			...(mapping.complete && previousSection.completed === true && { completed: true, completionPercent: 100 }),
		});
	}
	return { ...incoming, sectionList: [...sections.values()] };
}
