import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import type { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { SectionGameGradingMethod, type SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { GameGradeResultRepository } from '../repository/game.grade.result.repository';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';
import { resolveGradeProgress, resolveGradingStructure } from '../service/resolve.grade.progress';
import { applyGradePointRanges, calculateSectionGameGrade } from '../service/section.game.grading.calculator';

@Injectable()
export class CalculateGameLicenseGradeCommand {

	constructor(
		private readonly gradeRepository: GameGradeResultRepository,
	) {}

	async freezeBatch(
		licenseList: GameLicense[], snapshotList: GameProgressSnapshot[], rule: SectionGameGradingRule, cutoff: Date,
	): Promise<void> {
		const storedByLicenseId = await this.gradeRepository.findEligibleForFreeze(licenseList, rule, cutoff);
		const snapshotByLicenseId = new Map(snapshotList.map((snapshot) => [snapshot.gameLicense.id, snapshot]));
		const schemaVersion = rule.config.progressSchemaVersion;
		const resultList = licenseList.flatMap((license) => {
			if (license.startAt > cutoff) return [];
			const current = snapshotByLicenseId.get(license.id);
			const snapshot = current && resolveGradeProgress(current, schemaVersion, cutoff);
			const stored = storedByLicenseId.get(license.id);
			const previous = stored?.progressSnapshot && stored.sourceProgressHash === getGameProgressSnapshotHash(
				schemaVersion, stored.sourceProgressContent,
			) ? stored : undefined;
			// A mismatched report cannot safely be treated as an empty attempt.
			if (!snapshot && !previous && (current?.cutoffSnapshot || (current && (!current.updatedAt || current.updatedAt <= cutoff)))) {
				return [];
			}
			const sourceProgressContent = snapshot?.content ?? previous?.sourceProgressContent ?? {};
			const structure = resolveGradingStructure(rule, license.gameVersion);
			const result = calculateSectionGameGrade(schemaVersion, structure, sourceProgressContent, rule.config);
			if (result.gradingProgress === 'incompatible') return [];
			const finalizeIncomplete = rule.config.method === SectionGameGradingMethod.COMPLETION_THRESHOLD
				&& rule.config.sectionIndexList.length > 0;
			if (finalizeIncomplete && result.gradingProgress === 'pending') {
				Object.assign(result, { scoreGiven: 0, percentage: 0 });
			}
			if (result.scoreGiven == null) return [];
			const content = applyGradePointRanges({ ...result, gradingProgress: 'fully_graded' }, rule.config);
			return [{
				gameLicense: license,
				gradingRule: rule,
				ruleRevision: rule.revision,
				frozen: true,
				progressSnapshot: snapshot ? current : previous?.progressSnapshot ?? null,
				sourceProgressRevisionId: snapshot?.revisionId ?? previous?.sourceProgressRevisionId ?? null,
				sourceProgressRevisionNumber: snapshot?.revisionNumber ?? previous?.sourceProgressRevisionNumber ?? 0,
				sourceProgressUpdatedAt: snapshot?.updatedAt ?? previous?.sourceProgressUpdatedAt ?? cutoff,
				sourceProgressContent,
				sourceProgressHash: getGameProgressSnapshotHash(schemaVersion, sourceProgressContent),
				createdAt: cutoff,
				content,
			}];
		});
		// Incompatible attempts retain their last valid result. The reader checks the revision before publication.
		await this.gradeRepository.recordBatch(resultList);
	}

}
