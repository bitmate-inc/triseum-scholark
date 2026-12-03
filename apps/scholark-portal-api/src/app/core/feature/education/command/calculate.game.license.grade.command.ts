import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { GameGradeResultRepository } from '../repository/game.grade.result.repository';
import { SectionGameGradingRuleRepository } from '../repository/section.game.grading.rule.repository';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';
import { calculateSectionGameGrade } from '../service/section.game.grading.calculator';

@Injectable()
export class CalculateGameLicenseGradeCommand {

	constructor(
		private readonly ruleRepository: SectionGameGradingRuleRepository,
		private readonly gradeRepository: GameGradeResultRepository,
	) {}

	async gradeProgress(license: GameLicense, snapshot: GameProgressSnapshot): Promise<void> {
		const listing = license.sectionGameListing;
		if (!listing || !snapshot.updatedAt || snapshot.updatedAt > listing.endAt) {
			return;
		}
		const gradingRule = await this.ruleRepository.findLatest(listing.id!, listing.endAt);
		if (!gradingRule) {
			return;
		}

		await this.gradeRepository.recordBatch([this.buildGrade(license, snapshot, gradingRule)]);
	}

	async gradeBatch(
		licenseList: GameLicense[],
		snapshotList: GameProgressSnapshot[],
		gradingRule: SectionGameGradingRule,
		cutoff: Date,
	): Promise<void> {
		const licenseById = new Map(licenseList.map((license) => [license.id!, license]));
		await this.gradeRepository.recordBatch(snapshotList.flatMap((snapshot) =>
			snapshot.updatedAt && snapshot.updatedAt <= cutoff
				? [this.buildGrade(licenseById.get(snapshot.gameLicense.id!)!, snapshot, gradingRule)]
				: [],
		));
	}

	private buildGrade(license: GameLicense, snapshot: GameProgressSnapshot, gradingRule: SectionGameGradingRule) {
		return {
			content: calculateSectionGameGrade(
				snapshot.schemaVersion,
				license.gameVersion.progressStructure,
				snapshot.content,
				gradingRule.config,
			),
			gameLicense: license,
			gradingRule,
			progressSnapshot: snapshot,
			sourceProgressContent: snapshot.content,
			sourceProgressHash: getGameProgressSnapshotHash(snapshot.schemaVersion, snapshot.content),
			sourceProgressRevisionId: snapshot.revisionId ?? snapshot.id,
			sourceProgressRevisionNumber: snapshot.revisionNumber,
			sourceProgressUpdatedAt: snapshot.updatedAt,
		};
	}

}
