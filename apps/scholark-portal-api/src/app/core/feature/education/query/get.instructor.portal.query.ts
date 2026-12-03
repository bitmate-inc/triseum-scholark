import { raw } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { Instructor } from '../model/instructor.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getEffectiveSectionGameGradingRuleList } from '../service/section.game.grade.lifecycle';
import { type EffectiveGradeResult, findEffectiveGradeResults } from './find.effective.grade.results';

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
		const rosterListingIdList = options.listingId
			? sectionGameListingIdList.filter((id) => id === options.listingId)
			: sectionGameListingIdList;
		const now = new Date();
		const offset = options.offset ?? 0;
		const rosterRowList = rosterListingIdList.length === 0 ? [] : await this.entityManager.execute<{
			id: string | null;
			listing_id: string;
			total: number;
		}[]>(`
			WITH ranked AS (
				SELECT id, section_game_listing_id AS listing_id, user_id, start_at, end_at, created_at,
					CASE WHEN start_at > ? THEN 1 WHEN end_at > ? THEN 2 ELSE 0 END AS status_order
				FROM game_license
				WHERE section_game_listing_id IN (
					SELECT id FROM section_game_listing WHERE section_id = ?
						AND (?::uuid IS NULL OR id = ?::uuid)
				)
					AND (?::uuid IS NULL OR user_id = ?::uuid)
			), latest AS (
				SELECT DISTINCT ON (listing_id, user_id) *
				FROM ranked
				ORDER BY listing_id, user_id, status_order DESC, start_at DESC, end_at DESC, created_at DESC, id DESC
			), numbered AS (
				SELECT latest.id, listing_id,
					row_number() OVER (PARTITION BY listing_id ORDER BY lower(account.last_name) NULLS LAST,
						lower(account.first_name) NULLS LAST, lower(account.email), latest.id) AS position,
					count(*) OVER (PARTITION BY listing_id) AS total
				FROM latest
				JOIN user_account AS account ON account.id = latest.user_id
				LEFT JOIN game_progress_snapshot AS progress ON progress.game_license_id = latest.id
				CROSS JOIN LATERAL (
					SELECT CASE WHEN jsonb_typeof(progress.content #> '{summary,completionPercent}') = 'number'
						THEN (progress.content #>> '{summary,completionPercent}')::numeric END AS completion
				) AS metric
				WHERE strpos(lower(concat_ws(' ', account.first_name, account.last_name, account.email)), lower(?)) > 0
					AND CASE ? WHEN 'unreported' THEN metric.completion IS NULL
						WHEN 'incomplete' THEN metric.completion < 100
						WHEN 'complete' THEN metric.completion >= 100 ELSE true END
			)
			SELECT CASE WHEN position > ? AND position <= ? THEN id END AS id, listing_id, total
			FROM numbered WHERE position = 1 OR (position > ? AND position <= ?) ORDER BY listing_id, position
		`, [now, now, sectionId, options.listingId ?? null, options.listingId ?? null,
			options.studentId ?? null, options.studentId ?? null, options.search?.trim() ?? '', options.progress ?? 'all', offset, offset + 50, offset, offset + 50]);
		const licenseIdList = rosterRowList.flatMap(({ id }) => id ? [id] : []);
		const loadedLicenseList = licenseIdList.length === 0 ? [] : await this.entityManager.find(
			GameLicense, { id: { $in: licenseIdList } },
			{ populate: ['user', 'sectionGameListing'], orderBy: { createdAt: 'DESC' } },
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
				{ orderBy: { revision: 'DESC' } },
			);
		const latestGradingRuleList = getEffectiveSectionGameGradingRuleList(gradingRuleList, sectionGameListingList);
		const progressSnapshotList = gameLicenseList.length === 0
			? []
			: options.studentId
				? await this.entityManager.find(GameProgressSnapshot, { gameLicense: { $in: gameLicenseList } })
				: await this.entityManager.createQueryBuilder(GameProgressSnapshot, 'snapshot')
					.select(['id', 'gameLicense', 'revisionId', 'schemaVersion', 'updatedAt', raw(`
						CASE WHEN snapshot.revision_id IS NULL THEN snapshot.content
						ELSE jsonb_build_object('summary', jsonb_build_object(
							'completionPercent', snapshot.content #> '{summary,completionPercent}',
							'completed', snapshot.content #> '{summary,completed}'
						)) END AS content
					`)])
					.where({ gameLicense: { $in: gameLicenseList } }).getResultList() as GameProgressSnapshot[];
		const gradeResultList = await findEffectiveGradeResults(
			this.entityManager, gameLicenseList, latestGradingRuleList, progressSnapshotList, now,
		);

		return {
			section,
			sectionGameListingList,
			rosterCountByListingId: new Map(rosterRowList.map(({ listing_id, total }) => [listing_id, Number(total)])),
			includeProgressDetails: !!options.studentId,
			gameLicenseList,
			progressSnapshotList,
			gradingRuleList: latestGradingRuleList,
			gradeResultList,
		};
	}

}
