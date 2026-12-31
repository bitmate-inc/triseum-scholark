import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { SectionGameGradingRule } from '../../grading/model/section.game.grading.rule.entity';
import { type EffectiveGradeResult, findEffectiveGradeResults } from '../../grading/query/find.effective.grade.results';
import { Section } from '../model/section.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getListingCounts } from './get.instructor.listing.counts';
import { getInstructorRosterPage } from './get.instructor.roster.page.query';
import { getInstructorSectionMetadata } from './get.instructor.section.metadata.query';
import { getInstructorStudentLicense } from './get.instructor.student.license.query';
import { getProgressSnapshots } from './get.progress.snapshots';

export { GetInstructorProfileQuery } from './get.instructor.profile.query';
export { GetInstructorSectionListQuery } from './get.instructor.section.list.query';

export interface InstructorRosterOptions {
	listingId?: string;
	studentId?: string;
	offset?: number;
	search?: string;
	progress?: string;
	sortBy?: 'student' | 'progress' | 'lastReport';

	sortDirection?: 'asc' | 'desc';
}

export interface InstructorListingCounts {
	studentCount: number;
	reportingCount: number;
	hasGradingRule: boolean;
}

export interface GetInstructorSectionResult {
	referenceDate?: Date;
	countByListingId?: Map<string, InstructorListingCounts>;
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
	totalItemCount?: number;
	countByListingId?: Map<string, InstructorListingCounts>;
	sectionList: Section[];
	sectionGameListingList: SectionGameListing[];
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
			: await getInstructorRosterPage(this.entityManager, sectionGameListingIdList, options, now);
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
		const includeProgressDetails = !!options.studentId;
		const progressSnapshotList = await getProgressSnapshots(this.entityManager, gameLicenseList, gradingRuleList, now, !includeProgressDetails);
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, gameLicenseList, gradingRuleList, now, progressSnapshotList, !includeProgressDetails,
		);

		return {
			referenceDate: now,
			countByListingId: options.studentId || !sectionGameListingIdList.length ? undefined
				: await getListingCounts(this.entityManager, sectionGameListingIdList, now),
			section,
			sectionGameListingList,
			rosterCountByListingId: new Map(rosterRowList.map(({ listing_id, total }) => [listing_id, Number(total)])),
			includeProgressDetails,
			gameLicenseList,
			progressSnapshotList,
			gradingRuleList,
			gradeResultList,
		};
	}

}
