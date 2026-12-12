import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { SectionGameGradingMethod, type SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { GameGradeResultRepository } from '../repository/game.grade.result.repository';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';
import { applyGradePointRanges, calculateSectionGameGrade } from '../service/section.game.grading.calculator';

@Injectable()
export class CalculateGameLicenseGradeCommand {

	constructor(
		private readonly gradeRepository: GameGradeResultRepository,
	) {}

	async freezeBatch(
		licenses: GameLicense[], snapshots: GameProgressSnapshot[], rule: SectionGameGradingRule, cutoff: Date,
	): Promise<void> {
		const stored = await this.gradeRepository.findEligibleForFreeze(licenses, rule, cutoff);
		const byLicense = new Map(snapshots.map((snapshot) => [snapshot.gameLicense.id, snapshot]));
		const resultList = licenses.flatMap((license) => {
			if (license.startAt > cutoff) {
				return [];
			}
			const current = byLicense.get(license.id);
			const archived = current?.cutoffSnapshot;
			const snapshot = current?.updatedAt && current.updatedAt <= cutoff ? current : archived && current
				? Object.assign(new GameProgressSnapshot(), current, { ...archived, updatedAt: new Date(archived.updatedAt) })
				: undefined;
			const grade = snapshot && this.buildGrade(license, snapshot, rule);
			const finalizeIncomplete = rule.config.method === SectionGameGradingMethod.COMPLETION_THRESHOLD
				&& rule.config.sectionIndexList.length > 0;
			const legacy = stored.get(license.id);
			const legacyContent = legacy?.progressSnapshot && calculateSectionGameGrade(
				rule.config.progressSchemaVersion, license.gameVersion.progressStructure, legacy.sourceProgressContent, rule.config,
			);
			const completionPoints = rule.config.method === SectionGameGradingMethod.COMPLETION_POINTS;
			const content = grade?.content ?? legacyContent ?? (completionPoints
				? calculateSectionGameGrade(rule.config.progressSchemaVersion, license.gameVersion.progressStructure, {}, rule.config)
				: undefined);
			if (!content && !finalizeIncomplete) {
				return [];
			}
			return [{
				...grade,
				gameLicense: license,
				gradingRule: rule,
				frozen: true,
				sourceProgressRevisionId: snapshot?.revisionId ?? legacy?.sourceProgressRevisionId,
				progressSnapshot: snapshot ?? legacy?.progressSnapshot ?? null,
				sourceProgressUpdatedAt: snapshot?.updatedAt ?? legacy?.sourceProgressUpdatedAt ?? cutoff,
				sourceProgressContent: snapshot?.content ?? legacy?.sourceProgressContent ?? {},
				sourceProgressHash: grade?.sourceProgressHash ?? legacy?.sourceProgressHash ?? getGameProgressSnapshotHash(rule.config.progressSchemaVersion, {}),
				createdAt: cutoff,
				content: finalizeIncomplete && (!content || content.gradingProgress === 'pending') ? applyGradePointRanges({
					activityProgress: content?.activityProgress ?? 'unknown',
					gradingProgress: 'fully_graded' as const,
					scoreGiven: 0,
					scoreMaximum: rule.config.scoreMaximum,
					percentage: 0,
					sectionResultList: content?.sectionResultList ?? [],
				}, rule.config) : completionPoints && content?.gradingProgress === 'pending'
					? { ...content, gradingProgress: 'fully_graded' as const } : content!,
			}];
		});
		const gradedIds = new Set(resultList.map(({ gameLicense }) => gameLicense.id));
		await this.gradeRepository.removeGrades(licenses.filter(({ id }) => !gradedIds.has(id)), rule);
		await this.gradeRepository.recordBatch(resultList);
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
