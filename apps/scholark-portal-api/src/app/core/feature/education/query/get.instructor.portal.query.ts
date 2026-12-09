import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { getProgressSnapshotSummaries } from '../../game/query/get.progress.snapshot.summaries.query';
import { Instructor } from '../model/instructor.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { type EffectiveGradeResult, findEffectiveGradeResults } from './find.effective.grade.results';
import { getInstructorRosterPage } from './get.instructor.roster.page.query';
import { getInstructorSectionMetadata } from './get.instructor.section.metadata.query';
import { getInstructorStudentLicense } from './get.instructor.student.license.query';

export interface InstructorRosterOptions {
	listingId?: string;
	studentId?: string;
	offset?: number;
	search?: string;
	progress?: string;
}

export interface GetInstructorSectionResult {
	rosterCountByListingId: Map<string, number>;
	includeProgressDetails: boolean;
	section: Section;
	sectionGameListingList: SectionGameListing[];
	gameLicenseList: GameLicense[];
	progressSnapshotList: GameProgressSnapshot[];
	gradingRuleList: SectionGameGradingRule[];
	gradeResultList: EffectiveGradeResult[];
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

	async execute(userId: string, sectionId: string, options: InstructorRosterOptions = {}): Promise<GetInstructorSectionResult | undefined> {
		const metadata = await getInstructorSectionMetadata(this.entityManager, userId, sectionId, options);
		if (!metadata) {
			return undefined;
		}
		const { section, sectionGameListingList } = metadata;

		const sectionGameListingIdList = sectionGameListingList.map(({ id }) => id!);
		const now = new Date();
		const rosterRowList = options.studentId
			? options.listingId && sectionGameListingIdList.includes(options.listingId)
				? await getInstructorStudentLicense(this.entityManager, options.listingId, options.studentId, now)
				: []
			: await getInstructorRosterPage(this.entityManager, sectionId, sectionGameListingIdList, options, now);
		const licenseIdList = rosterRowList.flatMap(({ id }) => id ? [id] : []);
		const loadedLicenseList = licenseIdList.length === 0 ? [] : await this.entityManager.find(
			GameLicense, { id: { $in: licenseIdList } },
			{ populate: ['user', 'sectionGameListing', 'gameVersion'], orderBy: { createdAt: 'DESC' } },
		);
		const licenseById = new Map(loadedLicenseList.map((license) => [license.id!, license]));
		const gameLicenseList = licenseIdList.flatMap((id) => {
			const license = licenseById.get(id);
			return license ? [license] : [];
		});

		const gradingRuleList = sectionGameListingIdList.length === 0
			? []
			: await this.entityManager.find(
				SectionGameGradingRule,
				{ sectionGameListing: { id: { $in: sectionGameListingIdList } } },
			);
		const progressSnapshotList = gameLicenseList.length === 0
			? []
			: options.studentId
				? await this.entityManager.find(GameProgressSnapshot, { gameLicense: { $in: gameLicenseList } }, { exclude: ['cutoffSnapshot'] })
				: await getProgressSnapshotSummaries(this.entityManager, gameLicenseList);
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, gameLicenseList, gradingRuleList, now,
		);

		return {
			section,
			sectionGameListingList,
			rosterCountByListingId: new Map(rosterRowList.map(({ listing_id, total }) => [listing_id, Number(total)])),
			includeProgressDetails: !!options.studentId,
			gameLicenseList,
			progressSnapshotList,
			gradingRuleList: gradingRuleList,
			gradeResultList,
		};
	}

}
