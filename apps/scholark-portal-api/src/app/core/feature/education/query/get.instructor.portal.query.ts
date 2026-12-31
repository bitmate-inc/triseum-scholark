import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { isGameVersionSupported } from '../../game/model/game.version.entity';
import { Instructor } from '../model/instructor.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { calculateSectionGameGrade } from '../service/section.game.grading.calculator';
import { type EffectiveGradeResult, findEffectiveGradeResults } from './find.effective.grade.results';
import { getInstructorGameProgressStatistics } from './get.instructor.game.progress.statistics';
import { getInstructorRosterPage } from './get.instructor.roster.page.query';
import { getInstructorSectionMetadata } from './get.instructor.section.metadata.query';
import { getInstructorStudentLicense } from './get.instructor.student.license.query';
import { getListingAcquisitionCodes } from './get.listing.acquisition.codes';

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
	countByListingId?: Map<string, InstructorListingCounts>;
	sectionList: Section[];
	sectionGameListingList: SectionGameListing[];
}

async function getListingCounts(entityManager: EntityManager, listingIdList: string[], now: Date) {
	const countByListingId = new Map<string, InstructorListingCounts>();
	if (!listingIdList.length) return countByListingId;
	const rowList = await entityManager.execute<(InstructorListingCounts & { id: string })[]>(`
		WITH latest AS (
			SELECT DISTINCT ON (section_game_listing_id, user_id) id, section_game_listing_id
			FROM game_license
			WHERE section_game_listing_id IN (?)
			ORDER BY section_game_listing_id, user_id, CASE WHEN start_at > ? THEN 1 WHEN end_at > ? THEN 2 ELSE 0 END DESC,
				start_at DESC, end_at DESC, created_at DESC, id DESC
		)
		SELECT listing.id, count(latest.id)::int AS "studentCount", count(progress.game_license_id)::int AS "reportingCount",
			EXISTS (SELECT 1 FROM section_game_grading_rule WHERE section_game_listing_id = listing.id) AS "hasGradingRule"
		FROM section_game_listing AS listing
		JOIN game_version AS version ON version.id = listing.game_version_id
		LEFT JOIN latest ON latest.section_game_listing_id = listing.id
		LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = latest.id
			AND (version.progress_structure->>'schemaVersion' IS NULL OR progress.schema_version = (version.progress_structure->>'schemaVersion')::int)
		WHERE listing.id IN (?)
		GROUP BY listing.id
	`, [listingIdList, now, now, listingIdList]);
	for (const row of rowList) countByListingId.set(row.id, row);
	return countByListingId;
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

		const countByListingId = await getListingCounts(this.entityManager, sectionGameListingList.map(({ id }) => id!), new Date());
		return { sectionList, sectionGameListingList, countByListingId };
	}

}

@Injectable()
export class GetInstructorSectionQuery {

	async getProgressStatistics(userId: string, sectionId: string, listingId: string) {
		const metadata = await getInstructorSectionMetadata(this.entityManager, userId, sectionId, { listingId });
		const listing = metadata?.sectionGameListingList[0];
		return listing ? getInstructorGameProgressStatistics(this.entityManager, listing) : undefined;
	}

	async getAcquisitionLinks(userId: string, sectionId: string, listingId: string) {
		const metadata = await getInstructorSectionMetadata(this.entityManager, userId, sectionId, { listingId });
		const listing = metadata?.sectionGameListingList[0];
		if (!listing) return undefined;
		return {
			designatedPayor: listing.designatedPayor,
			canEmail: !listing.revisionOf && listing.canBeAcquired() && isGameVersionSupported(listing.gameVersion),
			codeList: listing.designatedPayor === 'institution'
				? await getListingAcquisitionCodes(this.entityManager, listingId, true) : [],
		};
	}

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
			: await this.entityManager.find(GameProgressSnapshot, { gameLicense: { $in: gameLicenseList } }, { exclude: ['cutoffSnapshot'] });
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, gameLicenseList, gradingRuleList, now,
		);
		const snapshotByLicenseId = new Map(progressSnapshotList.map((snapshot) => [snapshot.gameLicense?.id, snapshot]));
		for (const license of gameLicenseList) {
			const snapshot = snapshotByLicenseId.get(license.id);
			const listing = license.sectionGameListing;
			const rule = gradingRuleList.find((item) => item.sectionGameListing.id === listing?.id);
			if (snapshot && listing && listing.endAt > now && !listing.gradesFrozenAt && rule) {
				gradeResultList.push({
					gameLicense: license,
					gradingRule: rule,
					createdAt: now,
					content: calculateSectionGameGrade(
						snapshot.schemaVersion, license.gameVersion.progressStructure, snapshot.content, rule.config,
					),
				});
			}
		}

		return {
			countByListingId: options.studentId || !sectionGameListingIdList.length ? undefined
				: await getListingCounts(this.entityManager, sectionGameListingIdList, now),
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
