import { LockMode } from '@mikro-orm/core';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import type { GameLicense } from '../model/game.license.entity';
import { type GameProgressSnapshotContent } from '../model/game.progress.snapshot.entity';
import { POWER_SCORE_METRIC_KEY } from '../model/game.progress.structure';
import { GameLicenseRepository } from '../repository/game.license.repository';
import { GameProgressSnapshotRepository } from '../repository/game.progress.snapshot.repository';

@Injectable()
export class SaveGameProgressCommand {

	constructor(
		private readonly progressRepository: GameProgressSnapshotRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly licenseRepository: GameLicenseRepository,
	) {}

	async execute(license: GameLicense, progressData: GameProgressSnapshotContent & { schemaVersion: number }): Promise<Date> {
		let content: GameProgressSnapshotContent = {
			summary: progressData.summary,
			sectionList: progressData.sectionList,
		};

		return this.unitOfWork.transactional(async () => {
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
			const updatedAt = new Date();
			if (!lockedLicense?.isActive(updatedAt)) {
				throw new UnauthorizedException('Game license is unavailable');
			}
			const powerScoreSectionIndices = new Set(license.gameVersion.progressStructure?.sectionList
				.filter((section) => section.metricList.some((metric) => metric.key === POWER_SCORE_METRIC_KEY))
				.map((section) => section.sectionIndex));
			if (powerScoreSectionIndices.size) {
				const previous = await this.progressRepository.findOneBy({ gameLicense: license.id });
				if (previous?.schemaVersion === progressData.schemaVersion && powerScoreSectionIndices.size) {
					content = preserveWonLevels(previous.content, content, powerScoreSectionIndices);
				}
			}
			const snapshot = await this.progressRepository.replace({
				content,
				gameLicense: license,
				schemaVersion: progressData.schemaVersion,
				updatedAt,
			});
			if (powerScoreSectionIndices.size) {
				await this.progressRepository.replacePowerScores(snapshot, powerScoreSectionIndices);
			}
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
