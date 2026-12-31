import { EntityManager, raw } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameAcquisition } from '../../acquisition/model/game.acquisition.entity';
import { getProgressSnapshots } from '../../education/query/get.progress.snapshots';
import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { SectionGameGradingRule } from '../../grading/model/section.game.grading.rule.entity';
import { type EffectiveGradeResult, findEffectiveGradeResults } from '../../grading/query/find.effective.grade.results';

export type UserLibraryItem = {
	referenceDate?: Date;
	license: GameLicense;
	acquisition?: GameAcquisition;
	progressSnapshot?: GameProgressSnapshot;
	gradeResult?: EffectiveGradeResult;
	gradingRule?: SectionGameGradingRule;
};

@Injectable()
export class GetUserLibraryQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, sectionOnly = false, licenseId?: string, summaryOnly = false): Promise<UserLibraryItem[]> {
		const result = await this.getList(userId, sectionOnly, summaryOnly, undefined, undefined, licenseId);
		return result.itemList;
	}

	async getList(
		userId: string, sectionOnly: boolean, summaryOnly: boolean,
		page?: { limit: number; offset: number }, institutionId?: string, licenseId?: string,
	) {
		const now = new Date();
		const filter = {
			user: userId,
			...(licenseId && { id: licenseId }),
			...(institutionId ? { sectionGameListing: { section: { institution: institutionId } } }
				: sectionOnly ? { sectionGameListing: { $ne: null } } : {}),
		};
		const options = {
			...(summaryOnly && {
				exclude: [
					'gameVersion.game.mediaList', 'gameVersion.game.description', 'gameVersion.game.summary',
					'gameVersion.description',
				] as const,
			}),
			populate: [
				'gameVersion.game',
				...(summaryOnly ? [] : ['customization'] as const),
				'sectionGameListing.section.institution',
			] as const,
			orderBy: [
				{ [raw((alias) => `CASE WHEN ${alias}.start_at > ? THEN 1 WHEN ${alias}.end_at > ? THEN 2 ELSE 0 END`, [now, now])]: 'desc' as const },
				{ endAt: 'desc', createdAt: 'desc', id: 'asc' } as const,
			],
		};
		const [licenseList, totalItemCount] = page
			? await this.entityManager.findAndCount(GameLicense, filter, { ...options, ...page })
			: [await this.entityManager.find(GameLicense, filter, options), undefined];
		const metadata = page && sectionOnly ? await this.getInstitutionMetadata(userId) : {};
		const itemList = await this.hydrate(licenseList, now, summaryOnly);
		return { itemList, totalItemCount, ...metadata };
	}

	private async getInstitutionMetadata(userId: string) {
		const rowList = await this.entityManager.execute<{ id: string; name: string; slug: string; latest: Date | null }[]>(`
			SELECT institution.id, institution.name, institution.slug, max(progress.updated_at) AS latest
			FROM game_license AS license
			JOIN section_game_listing AS listing ON listing.id = license.section_game_listing_id
			JOIN section ON section.id = listing.section_id
			JOIN institution ON institution.id = section.institution_id
			LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = license.id
			WHERE license.user_id = ?
			GROUP BY institution.id
			ORDER BY latest DESC NULLS LAST, institution.id
		`, [userId]);
		return {
			institutionList: rowList.map(({ id, name, slug }) => ({ id, name, slug })),
			recentInstitutionId: rowList[0]?.latest ? rowList[0].id : undefined,
		};
	}

	private async hydrate(licenseList: GameLicense[], now: Date, summaryOnly: boolean): Promise<UserLibraryItem[]> {
		if (licenseList.length === 0) {
			return [];
		}

		const sectionGameListingIdList = [...new Set(
			licenseList.map((license) => license.sectionGameListing?.id).filter((id): id is string => Boolean(id)),
		)];
		const [acquisitionList, gradingRuleList] = await Promise.all([
			this.entityManager.find(GameAcquisition, {
				license: { $in: licenseList },
			}),
			sectionGameListingIdList.length === 0
				? Promise.resolve([])
				: this.entityManager.find(
					SectionGameGradingRule,
					{ sectionGameListing: { id: { $in: sectionGameListingIdList } } },
				),
		]);
		const progressSnapshotList = await getProgressSnapshots(this.entityManager, licenseList, gradingRuleList, now, summaryOnly);
		const acquisitionByLicenseId = new Map(acquisitionList.map((acquisition) => [acquisition.license.id, acquisition]));
		const progressSnapshotByLicenseId = new Map(
			progressSnapshotList.map((progressSnapshot) => [progressSnapshot.gameLicense.id, progressSnapshot]),
		);
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, licenseList, gradingRuleList, now, progressSnapshotList, summaryOnly,
		);
		const currentGradeResultByLicenseId = new Map(gradeResultList.map((grade) => [grade.gameLicense.id!, grade]));

		const ruleByListingId = new Map(gradingRuleList.map((rule) => [rule.sectionGameListing.id, rule]));
		return licenseList
			.map((license) => {
				const gradeResult = currentGradeResultByLicenseId.get(license.id!);

				return {
					referenceDate: now,
					license,
					acquisition: acquisitionByLicenseId.get(license.id!),
					progressSnapshot: progressSnapshotByLicenseId.get(license.id!),
					...(gradeResult ? { gradeResult } : {}),
					...(ruleByListingId.has(license.sectionGameListing?.id) ? { gradingRule: ruleByListingId.get(license.sectionGameListing?.id) } : {}),
				};
			});
	}

}