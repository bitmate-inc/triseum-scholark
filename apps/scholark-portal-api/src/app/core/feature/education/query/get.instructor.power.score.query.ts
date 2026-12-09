import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { POWER_SCORE_METRIC_KEY } from '../../game/model/game.progress.structure';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { findInstructorId } from './get.instructor.section.metadata.query';

export interface InstructorPowerScoreEntry {
	rank: number;
	firstName: string | null;
	lastName: string | null;
	powerScore: number;
}

@Injectable()
export class GetInstructorPowerScoreQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(
		userId: string,
		sectionId: string,
		listingId: string,
		sectionIndex: string,
	): Promise<InstructorPowerScoreEntry[] | undefined> {
		const instructorId = await findInstructorId(this.entityManager, userId);
		if (!instructorId) {
			return undefined;
		}
		const listing = await this.entityManager.findOne(SectionGameListing, {
			id: listingId,
			section: { id: sectionId, instructorList: instructorId },
		}, { populate: ['gameVersion'] });
		const structure = listing?.gameVersion.progressStructure;
		if (!listing || !structure || !structure.sectionList.some((section) => section.sectionIndex === sectionIndex
			&& section.metricList.some((metric) => metric.key === POWER_SCORE_METRIC_KEY && metric.pointsPossible === undefined))) {
			return undefined;
		}

		return this.entityManager.execute<InstructorPowerScoreEntry[]>(`
			WITH score AS (
				SELECT license.user_id, indexed.power_score
				FROM game_license_power_score AS indexed
				JOIN game_license AS license ON license.id = indexed.game_license_id
				JOIN game_progress_snapshot AS snapshot ON snapshot.game_license_id = license.id AND snapshot.power_score_indexed
				WHERE indexed.section_game_listing_id = ? AND license.game_version_id = ?
					AND indexed.schema_version = ? AND indexed.section_index = ?
				UNION ALL
				SELECT license.user_id, (level #>> '{metrics,powerScore}')::double precision AS power_score
				FROM game_license AS license
				JOIN game_progress_snapshot AS snapshot ON snapshot.game_license_id = license.id
				CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(snapshot.content -> 'sectionList') = 'array'
					THEN snapshot.content -> 'sectionList' ELSE '[]'::jsonb END) AS level
				WHERE license.section_game_listing_id = ? AND license.game_version_id = ?
					AND NOT snapshot.power_score_indexed AND snapshot.schema_version = ? AND level ->> 'sectionIndex' = ?
					AND level -> 'completed' = 'true'::jsonb
					AND jsonb_typeof(level #> '{metrics,powerScore}') = 'number'
				), best_score AS (
				SELECT user_id, max(power_score) AS power_score FROM score GROUP BY user_id
			)
			SELECT (rank() OVER (ORDER BY power_score DESC))::integer AS rank,
				account.first_name AS "firstName", account.last_name AS "lastName", power_score AS "powerScore"
			FROM best_score JOIN user_account AS account ON account.id = best_score.user_id
			ORDER BY power_score DESC, best_score.user_id
			LIMIT 50
		`, [listing.id, listing.gameVersion.id, structure.schemaVersion, sectionIndex,
			listing.id, listing.gameVersion.id, structure.schemaVersion, sectionIndex]);
	}

}
