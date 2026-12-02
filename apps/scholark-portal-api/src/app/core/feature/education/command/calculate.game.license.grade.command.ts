import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';
import { calculateSectionGameGrade } from '../service/section.game.grading.calculator';

@Injectable()
export class CalculateGameLicenseGradeCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(gameLicenseId: string): Promise<void> {
		const license = await this.entityManager.findOne(
			GameLicense,
			{ id: gameLicenseId },
			{ populate: ['sectionGameListing', 'gameVersion'] },
		);
		if (!license?.sectionGameListing) {
			return;
		}

		const [gradingRule, progressSnapshot] = await Promise.all([
			this.entityManager.findOne(
				SectionGameGradingRule,
				{
					sectionGameListing: license.sectionGameListing,
					createdAt: { $lte: license.sectionGameListing.endAt },
				},
				{ orderBy: { revision: 'DESC' } },
			),
			this.entityManager.findOne(GameProgressSnapshot, { gameLicense: license }),
		]);
		if (!gradingRule || !progressSnapshot
			|| (progressSnapshot.updatedAt && progressSnapshot.updatedAt > license.sectionGameListing.endAt)) {
			return;
		}
		const sourceProgressHash = getGameProgressSnapshotHash(progressSnapshot.schemaVersion, progressSnapshot.content);

		const gradeResult = this.entityManager.create(GameGradeResult, {
			content: calculateSectionGameGrade(
				progressSnapshot.schemaVersion,
				license.gameVersion.progressStructure,
				progressSnapshot.content,
				gradingRule.config,
			),
			gameLicense: license,
			gradingRule,
			progressSnapshot,
			sourceProgressContent: progressSnapshot.content,
			sourceProgressHash,
			sourceProgressUpdatedAt: progressSnapshot.updatedAt!,
		});

		await this.entityManager.upsert(GameGradeResult, gradeResult, {
			onConflictAction: 'ignore',
			onConflictFields: ['gameLicense', 'gradingRule', 'sourceProgressHash'],
		});
	}

}