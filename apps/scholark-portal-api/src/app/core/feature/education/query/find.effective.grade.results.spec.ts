import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../../game/model/game.license.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { findEffectiveGradeResults } from './find.effective.grade.results';

it('returns no grade before cutoff and returns the persisted grade at the cutoff', async () => {
	const cutoff = new Date('2030-01-01');
	const listing = { id: 'listing', gradesFrozenAt: cutoff, endAt: cutoff, gameVersion: { progressStructure: { schemaVersion: 1, sectionList: [] } } };
	const license = { id: 'license', sectionGameListing: listing, gameVersion: listing.gameVersion } as unknown as GameLicense;
	const rule = {
		revision: 1,
		sectionGameListing: listing, config: {
			method: 'completion_threshold', progressSchemaVersion: 1, sectionIndexList: [], scoreMaximum: 10, completionThresholdPercent: 80,
		}
	} as unknown as SectionGameGradingRule;
	const frozen = { gameLicense: license, gradingRule: rule, ruleRevision: 1, content: { scoreGiven: 0 } };
	const find = jest.fn().mockResolvedValue([frozen]);
	const em = { find } as unknown as EntityManager;
	await expect(findEffectiveGradeResults(em, [license], [rule], new Date(cutoff.getTime() - 1)))
		.resolves.toEqual([]);
	expect(find).not.toHaveBeenCalled();
	await expect(findEffectiveGradeResults(em, [license], [rule], cutoff)).resolves.toEqual([frozen]);
	expect(find).toHaveBeenCalledWith(GameGradeResult, expect.objectContaining({ frozen: true }), expect.anything());
	rule.revision = 2;
	await expect(findEffectiveGradeResults(em, [license], [rule], cutoff)).resolves.toEqual([]);

});
