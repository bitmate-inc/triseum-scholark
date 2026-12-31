import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import {
	dateTruncUnitByInterval,
	getDateRange,
	type GetPublisherRevenueReportQueryData,
	publisherReportScope,
	PublisherRevenueInterval,
} from './get.publisher.revenue.report.query';

export interface PublisherUsageCounts {
	eventCount: number;
	learnerCount: number;
	lastActivityAt: string | null;
}

export interface PublisherUsageReport {
	from: string;
	to: string;
	interval: PublisherRevenueInterval;
	total: PublisherUsageCounts;
	reportList: (PublisherUsageCounts & { gameId: string; gameTitle: string })[];
	timeSeriesList: (PublisherUsageCounts & { bucketStartAt: string })[];
}

@Injectable()
export class GetPublisherUsageReportQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, data: GetPublisherRevenueReportQueryData = {}): Promise<PublisherUsageReport> {
		const { from, to } = getDateRange(data);
		const interval = data.interval ?? PublisherRevenueInterval.DAY;
		const dateTruncUnit = dateTruncUnitByInterval[interval];
		const [report] = await this.entityManager.execute<Omit<PublisherUsageReport, 'from' | 'to' | 'interval'>[]>(`
			WITH ${publisherReportScope(data)}
			activity AS (
				SELECT version.game_id, license.user_id, event.occurred_at,
					to_char(date_trunc('${dateTruncUnit}', event.occurred_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS bucket
				FROM game_play_event AS event
				JOIN game_license AS license ON license.id = event.game_license_id
				JOIN game_version AS version ON version.id = event.game_version_id
				JOIN report_games ON report_games.id = version.game_id
				CROSS JOIN report_bounds
				WHERE event.occurred_at >= (report_bounds.from_date::timestamp AT TIME ZONE 'UTC')
					AND event.occurred_at < ((report_bounds.to_date + interval '1 day') AT TIME ZONE 'UTC')
					${data.scope === 'section' ? 'AND license.section_game_listing_id IS NOT NULL' : ''}
			), per_game AS (
				SELECT game.id AS "gameId", game.title AS "gameTitle",
					count(activity.user_id) AS "eventCount", count(DISTINCT activity.user_id) AS "learnerCount",
					max(activity.occurred_at) AS "lastActivityAt"
				FROM report_games AS game LEFT JOIN activity ON activity.game_id = game.id
				GROUP BY game.id, game.title
			), time_series AS (
				SELECT bucket AS "bucketStartAt", count(*) AS "eventCount", count(DISTINCT user_id) AS "learnerCount",
					max(occurred_at) AS "lastActivityAt"
				FROM activity GROUP BY bucket
			)
			SELECT (SELECT jsonb_build_object('eventCount', count(*), 'learnerCount', count(DISTINCT user_id),
				'lastActivityAt', max(occurred_at)) FROM activity) AS total,
				COALESCE((SELECT jsonb_agg(per_game ORDER BY "gameTitle", "gameId") FROM per_game), '[]') AS "reportList",
				COALESCE((SELECT jsonb_agg(time_series ORDER BY "bucketStartAt") FROM time_series), '[]') AS "timeSeriesList"
		`, [from, to, userId, ...(data.gameId ? [data.gameId] : [])]);
		return { from, to, interval, ...report };
	}

}
