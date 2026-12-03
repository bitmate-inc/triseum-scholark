import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';

export function getEffectiveSectionGameGradingRuleList(
	gradingRuleList: SectionGameGradingRule[],
	sectionGameListingList: SectionGameListing[],
): SectionGameGradingRule[] {
	const sectionGameListingById = new Map(sectionGameListingList.map((listing) => [listing.id!, listing]));
	const latestGradingRuleByListingId = new Map<string, SectionGameGradingRule>();

	for (const gradingRule of [...gradingRuleList].sort((first, second) => second.revision - first.revision)) {
		const sectionGameListing = sectionGameListingById.get(gradingRule.sectionGameListing.id!);
		if (!sectionGameListing
			|| (gradingRule.createdAt && gradingRule.createdAt > sectionGameListing.endAt)
			|| latestGradingRuleByListingId.has(sectionGameListing.id!)) {
			continue;
		}

		latestGradingRuleByListingId.set(sectionGameListing.id!, gradingRule);
	}

	return [...latestGradingRuleByListingId.values()];
}
