import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getGameProgressSnapshotHash } from './game.progress.snapshot.hash';
import { getCurrentOrFrozenGradeResultByLicenseId, getEffectiveSectionGameGradingRuleList } from './section.game.grade.lifecycle';

describe('section game grade lifecycle', () => {
	const cutoffAt = new Date('2026-11-02T00:00:00.000Z');
	const sectionGameListing = { endAt: cutoffAt, id: 'listing-1' } as SectionGameListing;

	it('uses the latest grading rule created on or before listing expiry', () => {
		const beforeExpiryRule = {
			sectionGameListing,
			createdAt: new Date(cutoffAt.getTime() - 1),
			id: 'rule-1',
			revision: 1,
		} as SectionGameGradingRule;
		const afterExpiryRule = {
			sectionGameListing,
			createdAt: new Date(cutoffAt.getTime() + 1),
			id: 'rule-2',
			revision: 2,
		} as SectionGameGradingRule;

		expect(getEffectiveSectionGameGradingRuleList(
			[afterExpiryRule, beforeExpiryRule],
			[sectionGameListing],
		)).toEqual([beforeExpiryRule]);
	});

	it('keeps grades live before expiry and freezes the latest eligible result afterward', () => {
		const license = {
			sectionGameListing,
			id: 'license-1',
		} as GameLicense;
		const beforeExpiryContent = { summary: { completionPercent: 70 } };
		const afterExpiryContent = { summary: { completionPercent: 100 } };
		const progressSnapshot = {
			content: afterExpiryContent,
			gameLicense: license,
			schemaVersion: 1,
			updatedAt: new Date(cutoffAt.getTime() + 1),
		} as GameProgressSnapshot;
		const frozenGradeResult = {
			createdAt: new Date(cutoffAt.getTime() - 2),
			gameLicense: license,
			sourceProgressHash: getGameProgressSnapshotHash(1, beforeExpiryContent),
			sourceProgressUpdatedAt: new Date(cutoffAt.getTime() - 2),
		} as GameGradeResult;
		const postExpiryGradeResult = {
			createdAt: new Date(cutoffAt.getTime() + 2),
			gameLicense: license,
			sourceProgressHash: getGameProgressSnapshotHash(1, afterExpiryContent),
			sourceProgressUpdatedAt: new Date(cutoffAt.getTime() + 1),
		} as GameGradeResult;

		expect(getCurrentOrFrozenGradeResultByLicenseId(
			[frozenGradeResult, postExpiryGradeResult],
			[license],
			[progressSnapshot],
			new Date(cutoffAt.getTime() - 1),
		).get(license.id!)).toBe(postExpiryGradeResult);
		expect(getCurrentOrFrozenGradeResultByLicenseId(
			[frozenGradeResult, postExpiryGradeResult],
			[license],
			[progressSnapshot],
			new Date(cutoffAt.getTime() + 3),
		).get(license.id!)).toBe(frozenGradeResult);
	});
});