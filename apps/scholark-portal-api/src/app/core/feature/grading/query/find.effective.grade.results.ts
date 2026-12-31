import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { resolveGradeProgress, resolveGradingStructure } from '../service/resolve.grade.progress';
import { calculateSectionGameGrade } from '../service/section.game.grading.calculator';

export type EffectiveGradeResult = Pick<GameGradeResult, 'id' | 'gameLicense' | 'gradingRule' | 'content' | 'createdAt' | 'ruleRevision'>;
export type GradeCalculationState = 'unassigned' | 'live' | 'pending' | 'final' | 'needs_review';

export function gradeCalculationState(
	license: GameLicense, rule: SectionGameGradingRule | undefined, result: EffectiveGradeResult | undefined, now: Date,
): GradeCalculationState {
	if (!rule || !license.sectionGameListing) return 'unassigned';
	if (license.sectionGameListing.endAt > now) {
		return result?.content.gradingProgress === 'incompatible' ? 'needs_review' : 'live';
	}
	if (!license.sectionGameListing.gradesFrozenAt) return 'pending';
	return result ? 'final' : 'needs_review';
}

export async function findEffectiveGradeResults(
	entityManager: EntityManager,
	licenseList: GameLicense[],
	ruleList: SectionGameGradingRule[],
	now: Date,
	snapshotList: GameProgressSnapshot[] = [],
	summaryOnly = false,
): Promise<EffectiveGradeResult[]> {
	// Only older rules lack their own copy of the progress structure.
	const unpinnedRuleList = ruleList.filter((rule) => !rule.progressStructure && rule.createdAt);
	if (unpinnedRuleList.length) {
		await entityManager.populate(unpinnedRuleList, ['sectionGameListing.gameVersion.runtimeHistory']);
	}
	const ruleByListingId = new Map(ruleList.map((rule) => [rule.sectionGameListing.id, rule]));
	const snapshotByLicenseId = new Map(snapshotList.map((snapshot) => [snapshot.gameLicense.id, snapshot]));
	const frozenLicenseList: GameLicense[] = [];
	const liveLicenseList: GameLicense[] = [];
	for (const license of licenseList) {
		const listing = license.sectionGameListing;
		if (!listing || !ruleByListingId.has(listing.id)) continue;
		if (listing.endAt > now) liveLicenseList.push(license);
		else if (listing.gradesFrozenAt) frozenLicenseList.push(license);
	}

	const resultList: EffectiveGradeResult[] = [];
	if (frozenLicenseList.length) {
		const frozenList = await entityManager.find(GameGradeResult, {
			gameLicense: { $in: frozenLicenseList }, gradingRule: { $in: ruleList }, frozen: true,
		}, { fields: ['id', 'gameLicense', 'gradingRule', 'ruleRevision', 'content', 'createdAt'] });
		const licenseById = new Map(frozenLicenseList.map((license) => [license.id, license]));
		for (const result of frozenList) {
			const rule = ruleByListingId.get(licenseById.get(result.gameLicense.id)?.sectionGameListing?.id);
			if (!rule || rule.id !== result.gradingRule.id || rule.revision !== result.ruleRevision
				|| result.content.scoreGiven == null || result.content.gradingProgress === 'incompatible') continue;
			resultList.push(result);
		}
	}

	const historicalLicenseList = liveLicenseList.filter((license) => {
		const snapshot = snapshotByLicenseId.get(license.id);
		const rule = ruleByListingId.get(license.sectionGameListing?.id)!;
		return snapshot && snapshot.schemaVersion !== rule.config.progressSchemaVersion;
	});
	if (historicalLicenseList.length) {
		const historicalList = await entityManager.find(GameProgressSnapshot,
			{ gameLicense: { $in: historicalLicenseList } }, { populate: ['schemaHistory'], exclude: ['cutoffSnapshot'] });
		for (const snapshot of historicalList) snapshotByLicenseId.set(snapshot.gameLicense.id, snapshot);
	}

	for (const license of liveLicenseList) {
		const snapshot = snapshotByLicenseId.get(license.id);
		if (!snapshot) continue;
		const rule = ruleByListingId.get(license.sectionGameListing?.id)!;
		const progress = resolveGradeProgress(snapshot, rule.config.progressSchemaVersion) ?? snapshot;
		const content = calculateSectionGameGrade(
			progress.schemaVersion, resolveGradingStructure(rule, license.gameVersion), progress.content, rule.config,
		);
		resultList.push({
			gameLicense: license, gradingRule: rule, ruleRevision: rule.revision, createdAt: progress.updatedAt, content,
		});
	}
	return summaryOnly ? resultList.map((result) => ({
		...result, content: { ...result.content, sectionResultList: [] },
	})) : resultList;
}
