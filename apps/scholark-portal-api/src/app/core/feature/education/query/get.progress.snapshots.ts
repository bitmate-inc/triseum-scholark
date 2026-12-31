import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot, type GameProgressSnapshotContent } from '../../gameplay/model/game.progress.snapshot.entity';
import { SectionGameGradingMethod, type SectionGameGradingRule } from '../../grading/model/section.game.grading.rule.entity';

// The roster, its filters and library summaries use the same reported completion projection.
export const progressProjectionSql = `
	LEFT JOIN LATERAL (
		SELECT CASE
			WHEN progress.game_license_id IS NULL THEN 'unreported'
			WHEN progress.schema_version <> (version.progress_structure->>'schemaVersion')::int THEN 'incompatible'
			ELSE 'reported'
		END AS compatibility
	) AS report ON true
	LEFT JOIN LATERAL (
		SELECT CASE
			WHEN report.compatibility <> 'reported' THEN NULL
			WHEN jsonb_typeof(progress.content #> '{summary,completionPercent}') = 'number'
				THEN (progress.content #>> '{summary,completionPercent}')::numeric
			WHEN progress.content #> '{summary,completed}' = 'true'::jsonb THEN 100
			WHEN jsonb_typeof(progress.content->'sectionList') = 'array' AND progress.content->'sectionList' <> '[]'::jsonb THEN (
				SELECT 100.0 * count(won.section_index) / NULLIF(count(*), 0)
				FROM jsonb_array_elements(version.progress_structure->'sectionList') AS definition
				LEFT JOIN (
					SELECT DISTINCT level->>'sectionIndex' AS section_index
					FROM jsonb_array_elements(progress.content->'sectionList') AS level
					WHERE level->'completed' = 'true'::jsonb
				) AS won ON won.section_index = definition->>'sectionIndex'
				WHERE definition->>'sectionIndex' NOT LIKE '%.%'
			)
		END AS completion
		-- Keep the planner from inlining the section aggregate into each state comparison.
		OFFSET 0
	) AS metric ON true
	LEFT JOIN LATERAL (
		SELECT CASE
			WHEN report.compatibility <> 'reported' THEN report.compatibility
			WHEN metric.completion >= 100 THEN 'complete'
			WHEN metric.completion < 100 OR progress.content #> '{summary,completed}' = 'false'::jsonb THEN 'incomplete'
			ELSE 'unknown'
		END AS state
	) AS projection ON true
`;

export async function getProgressSnapshots(
	entityManager: EntityManager, licenseList: GameLicense[], ruleList: SectionGameGradingRule[], now: Date, summaryOnly: boolean,
): Promise<GameProgressSnapshot[]> {
	if (!licenseList.length) return [];
	if (!summaryOnly) {
		return entityManager.find(GameProgressSnapshot, { gameLicense: { $in: licenseList } }, { exclude: ['cutoffSnapshot'] });
	}
	const licenseById = new Map(licenseList.map((license) => [license.id!, license]));
	const ruleByListingId = new Map(ruleList.map((rule) => [rule.sectionGameListing.id, rule]));
	const detailIdList = licenseList.filter((license) => {
		const rule = ruleByListingId.get(license.sectionGameListing?.id);
		return rule?.config.method === SectionGameGradingMethod.POINTS && license.sectionGameListing!.endAt > now;
	}).map(({ id }) => id!);
	const rowList = await entityManager.execute<{
		id: string; game_license_id: string; schema_version: number; updated_at: Date; content: GameProgressSnapshotContent;
		state: string; completion: number | null;
	}[]>(`
		SELECT progress.id, progress.game_license_id, progress.schema_version, progress.updated_at,
			projection.state, metric.completion,
			CASE WHEN ${detailIdList.length ? 'progress.game_license_id IN (?)' : 'false'} THEN progress.content
			ELSE jsonb_build_object(
				'summary', jsonb_build_object('completed', progress.content #> '{summary,completed}',
					'completionPercent', progress.content #> '{summary,completionPercent}'),
				'sectionList', CASE WHEN listing.end_at > ? AND rule.id IS NOT NULL THEN (
					SELECT jsonb_agg(jsonb_build_object('sectionIndex', level->>'sectionIndex', 'completed', level->'completed'))
					FROM jsonb_array_elements(CASE WHEN jsonb_typeof(progress.content->'sectionList') = 'array'
						THEN progress.content->'sectionList' ELSE '[]'::jsonb END) AS level
					WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(rule.config->'sectionIndexList') AS selected WHERE selected = level->>'sectionIndex')
				) END
			) END AS content
		FROM game_progress_snapshot AS progress
		JOIN game_license AS license ON license.id = progress.game_license_id
		JOIN game_version AS version ON version.id = license.game_version_id
		LEFT JOIN section_game_listing AS listing ON listing.id = license.section_game_listing_id
		LEFT JOIN section_game_grading_rule AS rule ON rule.section_game_listing_id = listing.id
		${progressProjectionSql}
		WHERE progress.game_license_id IN (?)
	`, [...(detailIdList.length ? [detailIdList] : []), now, [...licenseById.keys()]]);
	return rowList.map((row) => Object.assign(new GameProgressSnapshot(), {
		id: row.id, gameLicense: licenseById.get(row.game_license_id)!, schemaVersion: row.schema_version,
		updatedAt: row.updated_at, content: { ...row.content, sectionList: row.content.sectionList ?? undefined }, progressState: row.state,
		displayCompletion: row.completion == null ? undefined : Number(row.completion),
	}));
}
