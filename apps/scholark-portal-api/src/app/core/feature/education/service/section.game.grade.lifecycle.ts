import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getGameProgressSnapshotHash } from './game.progress.snapshot.hash';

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

export function getCurrentOrFrozenGradeResultByLicenseId(
	gradeResultList: GameGradeResult[],
	gameLicenseList: GameLicense[],
	progressSnapshotList: GameProgressSnapshot[],
	referenceDate: Date,
): Map<string, GameGradeResult> {
	const gameLicenseById = new Map(gameLicenseList.map((license) => [license.id!, license]));
	const progressHashByLicenseId = new Map(
		progressSnapshotList.map((progressSnapshot) => [
			progressSnapshot.gameLicense.id!,
			getGameProgressSnapshotHash(progressSnapshot.schemaVersion, progressSnapshot.content),
		]),
	);
	const resultByLicenseId = new Map<string, GameGradeResult>();
	const orderedGradeResultList = [...gradeResultList].sort((first, second) =>
		getSourceProgressTimestamp(second) - getSourceProgressTimestamp(first)
		|| (second.createdAt?.getTime() ?? 0) - (first.createdAt?.getTime() ?? 0),
	);

	for (const gradeResult of orderedGradeResultList) {
		const licenseId = gradeResult.gameLicense.id!;
		const gameLicense = gameLicenseById.get(licenseId);
		if (!gameLicense || resultByLicenseId.has(licenseId)) {
			continue;
		}

		const listingEndAt = gameLicense.sectionGameListing?.endAt;
		const listingHasExpired = listingEndAt !== undefined && listingEndAt <= referenceDate;
		const sourceProgressUpdatedAt = gradeResult.sourceProgressUpdatedAt ?? gradeResult.createdAt;
		const isEligible = listingHasExpired
			? sourceProgressUpdatedAt !== undefined && sourceProgressUpdatedAt <= listingEndAt
			: progressHashByLicenseId.get(licenseId) === gradeResult.sourceProgressHash;

		if (isEligible) {
			resultByLicenseId.set(licenseId, gradeResult);
		}
	}

	return resultByLicenseId;
}

function getSourceProgressTimestamp(gradeResult: GameGradeResult): number {
	return gradeResult.sourceProgressUpdatedAt?.getTime() ?? gradeResult.createdAt?.getTime() ?? 0;
}