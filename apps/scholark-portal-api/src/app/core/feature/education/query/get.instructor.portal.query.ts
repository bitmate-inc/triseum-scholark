import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import { Instructor } from '../model/instructor.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getCurrentOrFrozenGradeResultByLicenseId, getEffectiveSectionGameGradingRuleList } from '../service/section.game.grade.lifecycle';

export interface GetInstructorSectionResult {
	section: Section;
	sectionGameListingList: SectionGameListing[];
	gameLicenseList: GameLicense[];
	progressSnapshotList: GameProgressSnapshot[];
	gradingRuleList: SectionGameGradingRule[];
	gradeResultList: GameGradeResult[];
}

export interface GetInstructorSectionListResult {
	sectionList: Section[];
	sectionGameListingList: SectionGameListing[];
}

@Injectable()
export class GetInstructorProfileQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string): Promise<Instructor | undefined> {
		const instructorUser = await this.entityManager.findOne(
			InstructorUser,
			{ user: userId },
			{ populate: ['instructor'] },
		);

		return instructorUser?.instructor;
	}

}

@Injectable()
export class GetInstructorSectionListQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string): Promise<GetInstructorSectionListResult> {
		const instructorUser = await this.entityManager.findOne(
			InstructorUser,
			{ user: userId },
			{ populate: ['instructor'] },
		);
		if (!instructorUser) {
			return { sectionList: [], sectionGameListingList: [] };
		}

		const sectionList = await this.entityManager.find(
			Section,
			{ instructorList: instructorUser.instructor.id! },
			{ populate: ['institution', 'courseList'], orderBy: { name: 'ASC' } },
		);
		const sectionIdList = sectionList.map(({ id }) => id!);
		const sectionGameListingList = sectionIdList.length === 0
			? []
			: await this.entityManager.find(
				SectionGameListing,
				{ section: { $in: sectionIdList } },
				{ populate: ['section', 'gameVersion.game'], orderBy: { createdAt: 'ASC' } },
			);

		return { sectionList, sectionGameListingList };
	}

}

@Injectable()
export class GetInstructorSectionQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, sectionId: string): Promise<GetInstructorSectionResult | undefined> {
		const instructorUser = await this.entityManager.findOne(
			InstructorUser,
			{ user: userId },
			{ populate: ['instructor'] },
		);
		if (!instructorUser) {
			return undefined;
		}

		const section = await this.entityManager.findOne(
			Section,
			{ id: sectionId, instructorList: instructorUser.instructor.id! },
			{ populate: ['institution', 'courseList'] },
		);
		if (!section) {
			return undefined;
		}

		const sectionGameListingList = await this.entityManager.find(
			SectionGameListing,
			{ section: section.id! },
			{ populate: ['gameVersion.game.publisher'], orderBy: { createdAt: 'ASC' } },
		);

		const sectionGameListingIdList = sectionGameListingList.map(({ id }) => id!);
		const gameLicenseList = sectionGameListingIdList.length === 0
			? []
			: await this.entityManager.find(
				GameLicense,
				{ sectionGameListing: { id: { $in: sectionGameListingIdList } } },
				{ populate: ['user', 'sectionGameListing'], orderBy: { createdAt: 'DESC' } },
			);
		const gradingRuleList = sectionGameListingIdList.length === 0
			? []
			: await this.entityManager.find(
				SectionGameGradingRule,
				{ sectionGameListing: { id: { $in: sectionGameListingIdList } } },
				{ orderBy: { revision: 'DESC' } },
			);
		const latestGradingRuleList = getEffectiveSectionGameGradingRuleList(gradingRuleList, sectionGameListingList);
		const [progressSnapshotList, gradeResultList] = gameLicenseList.length === 0
			? [[], []]
			: await Promise.all([
				this.entityManager.find(GameProgressSnapshot, {
					gameLicense: { $in: gameLicenseList },
				}),
				latestGradingRuleList.length === 0
					? Promise.resolve([])
					: this.entityManager.find(
						GameGradeResult,
						{
							gameLicense: { $in: gameLicenseList },
							gradingRule: { $in: latestGradingRuleList },
						},
						{ orderBy: { sourceProgressUpdatedAt: 'DESC', createdAt: 'DESC' }, populate: ['gradingRule'] },
					),
			]);
		const gradeResultByLicenseId = getCurrentOrFrozenGradeResultByLicenseId(
			gradeResultList,
			gameLicenseList,
			progressSnapshotList,
			new Date(),
		);

		return {
			section,
			sectionGameListingList,
			gameLicenseList,
			progressSnapshotList,
			gradingRuleList: latestGradingRuleList,
			gradeResultList: [...gradeResultByLicenseId.values()],
		};
	}

}
