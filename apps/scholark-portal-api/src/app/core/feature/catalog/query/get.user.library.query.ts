import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { SectionGameGradingRule } from '../../education/model/section.game.grading.rule.entity';
import { type EffectiveGradeResult, findEffectiveGradeResults } from '../../education/query/find.effective.grade.results';
import { getEffectiveSectionGameGradingRuleList } from '../../education/service/section.game.grade.lifecycle';
import { GameAcquisition } from '../../game/model/game.acquisition.entity';
import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';

export type UserLibraryItem = {
	license: GameLicense;
	acquisition?: GameAcquisition;
	progressSnapshot?: GameProgressSnapshot;
	gradeResult?: EffectiveGradeResult;
};

@Injectable()
export class GetUserLibraryQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, sectionOnly = false): Promise<UserLibraryItem[]> {
		const licenseList = await this.entityManager.find(
			GameLicense,
			{ user: userId, ...(sectionOnly ? { sectionGameListing: { $ne: null } } : {}) },
			{
				populate: [
					'gameVersion.game',
					'customization',
					'sectionGameListing.section',
					'sectionGameListing.customization',
				],
				orderBy: { endAt: 'desc' },
			},
		);
		if (licenseList.length === 0) {
			return [];
		}

		const sectionGameListingIdList = [...new Set(
			licenseList.map((license) => license.sectionGameListing?.id).filter((id): id is string => Boolean(id)),
		)];
		const [acquisitionList, progressSnapshotList, gradingRuleList] = await Promise.all([
			this.entityManager.find(GameAcquisition, {
				license: { $in: licenseList },
			}),
			this.entityManager.find(GameProgressSnapshot, {
				gameLicense: { $in: licenseList },
			}),
			sectionGameListingIdList.length === 0
				? Promise.resolve([])
				: this.entityManager.find(
					SectionGameGradingRule,
					{ sectionGameListing: { id: { $in: sectionGameListingIdList } } },
					{ orderBy: { revision: 'DESC' } },
				),
		]);
		const acquisitionByLicenseId = new Map(acquisitionList.map((acquisition) => [acquisition.license.id, acquisition]));
		const progressSnapshotByLicenseId = new Map(
			progressSnapshotList.map((progressSnapshot) => [progressSnapshot.gameLicense.id, progressSnapshot]),
		);
		const sectionGameListingList = licenseList
			.map((license) => license.sectionGameListing)
			.filter((listing): listing is NonNullable<GameLicense['sectionGameListing']> => Boolean(listing));
		const latestGradingRuleList = getEffectiveSectionGameGradingRuleList(gradingRuleList, sectionGameListingList);
		const now = new Date();
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, licenseList, latestGradingRuleList, progressSnapshotList, now,
		);
		const currentGradeResultByLicenseId = new Map(gradeResultList.map((grade) => [grade.gameLicense.id!, grade]));

		return licenseList
			.sort((firstLicense, secondLicense) => {
				const getStatusOrder = (license: GameLicense): number => {
					if (license.isActive(now)) return 2;
					if (license.startAt > now) return 1;

					return 0;
				};
				const firstStatusOrder = getStatusOrder(firstLicense);
				const secondStatusOrder = getStatusOrder(secondLicense);

				return secondStatusOrder - firstStatusOrder
					|| secondLicense.endAt.getTime() - firstLicense.endAt.getTime()
					|| secondLicense.createdAt!.getTime() - firstLicense.createdAt!.getTime();
			})
			.map((license) => {
				const gradeResult = currentGradeResultByLicenseId.get(license.id!);

				return {
					license,
					acquisition: acquisitionByLicenseId.get(license.id!),
					progressSnapshot: progressSnapshotByLicenseId.get(license.id!),
					...(gradeResult ? { gradeResult } : {}),
				};
			});
	}

}