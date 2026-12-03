import { raw } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../../game/model/game.license.entity';
import type { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';

export type EffectiveGradeResult = Pick<GameGradeResult, 'id' | 'gameLicense' | 'gradingRule' | 'content' | 'createdAt'>;

export async function findEffectiveGradeResults(
	entityManager: EntityManager,
	licenseList: GameLicense[],
	ruleList: SectionGameGradingRule[],
	snapshotList: GameProgressSnapshot[],
	now: Date,
): Promise<EffectiveGradeResult[]> {
	if (ruleList.length === 0 || licenseList.length === 0) {
		return [];
	}

	const expiredLicenseIdList = licenseList
		.filter((license) => license.sectionGameListing && license.sectionGameListing.endAt <= now)
		.map((license) => license.id!);
	const expiredLicenseIdSet = new Set(expiredLicenseIdList);
	const activeSnapshotList = snapshotList.filter((snapshot) => !expiredLicenseIdSet.has(snapshot.gameLicense.id!));
	const activeRevisionIdList = activeSnapshotList.flatMap((snapshot) => snapshot.revisionId ? [snapshot.revisionId] : []);
	const legacyConditionList = activeSnapshotList
		.filter((snapshot) => !snapshot.revisionId)
		.map((snapshot) => ({
			gameLicense: snapshot.gameLicense.id!,
			sourceProgressHash: getGameProgressSnapshotHash(snapshot.schemaVersion, snapshot.content),
		}));

	const query = entityManager.createQueryBuilder(GameGradeResult, 'grade')
		.select(['id', 'gameLicense', 'gradingRule', 'content', 'createdAt'])
		.distinctOn(['gameLicense'])
		.where({ gameLicense: { $in: licenseList }, gradingRule: { $in: ruleList } })
		.andWhere({
			$or: [
				{ sourceProgressRevisionId: { $in: activeRevisionIdList } },
				...legacyConditionList,
				{
					gameLicense: { $in: expiredLicenseIdList },
					[raw(`EXISTS (
						SELECT 1
						FROM game_license AS license
						JOIN section_game_listing AS listing ON listing.id = license.section_game_listing_id
						WHERE license.id = "grade"."game_license_id"
							AND "grade"."source_progress_updated_at" <= listing.end_at
					)`)]: [],
				},
			],
		})
		.orderBy({ gameLicense: 'ASC', sourceProgressRevisionNumber: 'DESC', sourceProgressUpdatedAt: 'DESC', createdAt: 'DESC', id: 'DESC' });
	const gradeResultList = await query.getResultList();
	await entityManager.populate(gradeResultList, ['gradingRule']);

	return gradeResultList;
}
