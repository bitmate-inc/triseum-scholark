import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../../game/model/game.license.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';

export type EffectiveGradeResult = Pick<GameGradeResult, 'id' | 'gameLicense' | 'gradingRule' | 'content' | 'createdAt'>;

export async function findEffectiveGradeResults(
	entityManager: EntityManager,
	licenseList: GameLicense[],
	ruleList: SectionGameGradingRule[],
	now: Date,
): Promise<EffectiveGradeResult[]> {
	const expiredLicenseList = licenseList.filter((license) => license.sectionGameListing && license.sectionGameListing.endAt <= now);
	return expiredLicenseList.length === 0 || ruleList.length === 0 ? [] : entityManager.find(GameGradeResult, {
		gameLicense: { $in: expiredLicenseList }, gradingRule: { $in: ruleList }, frozen: true,
	}, { fields: ['id', 'gameLicense', 'gradingRule', 'content', 'createdAt'], populate: ['gradingRule'] });
}
