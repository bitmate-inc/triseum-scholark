import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getEffectiveSectionGameGradingRuleList } from './section.game.grade.lifecycle';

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
});
