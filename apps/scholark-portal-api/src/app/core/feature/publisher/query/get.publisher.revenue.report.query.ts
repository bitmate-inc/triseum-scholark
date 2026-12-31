import { EntityManager } from '@mikro-orm/postgresql';
import { BadRequestException, Injectable } from '@nestjs/common';

import { createAcquisitionRevenueCte } from '../../game/query/acquisition.revenue.sql';
import { PublisherMember } from '../model/publisher.member.entity';

export enum PublisherRevenueInterval {
	DAY = 'day',
	WEEK = 'week',
	MONTH = 'month',
	YEAR = 'year',
}

export interface GetPublisherRevenueReportQueryData {
	from?: string;
	gameId?: string;
	interval?: PublisherRevenueInterval;
	scope?: 'section';
	to?: string;
}

export interface PublisherRevenueReportItem {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	institutionRevenueMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
}

export interface PublisherRevenueTimeSeriesItem {
	bucketStartAt: string;
	currency: string;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	institutionRevenueMinorUnitAmount: number;
}

export interface GetPublisherRevenueReportQueryResult {
	reportList: PublisherRevenueReportItem[];
	timeSeriesList: PublisherRevenueTimeSeriesItem[];
	from: string;
	interval: PublisherRevenueInterval;
	to: string;
}

type RawNumber = number | string | null | undefined;

interface PublisherRevenueReportRawRow extends Omit<PublisherRevenueReportItem,
	'institutionFundedLicenseCount' | 'paidAcquisitionCount' | 'paidSalesMinorUnitAmount' | 'institutionRevenueMinorUnitAmount'> {
	institutionFundedLicenseCount: RawNumber;
	paidAcquisitionCount: RawNumber;
	paidSalesMinorUnitAmount: RawNumber;
	institutionRevenueMinorUnitAmount: RawNumber;
}

interface PublisherRevenueTimeSeriesRawRow extends Omit<PublisherRevenueTimeSeriesItem,
	'paidAcquisitionCount' | 'paidSalesMinorUnitAmount' | 'institutionRevenueMinorUnitAmount'> {
	paidAcquisitionCount: RawNumber;
	paidSalesMinorUnitAmount: RawNumber;
	institutionRevenueMinorUnitAmount: RawNumber;
}

export const dateTruncUnitByInterval: Record<PublisherRevenueInterval, string> = {
	[PublisherRevenueInterval.DAY]: 'day',
	[PublisherRevenueInterval.WEEK]: 'week',
	[PublisherRevenueInterval.MONTH]: 'month',
	[PublisherRevenueInterval.YEAR]: 'year',
};

function numberValue(value: RawNumber): number {
	return Number(value ?? 0);
}

function dateValue(value: string): Date {
	return new Date(`${value}T00:00:00.000Z`);
}

function dateString(value: Date): string {
	return value.toISOString().slice(0, 10);
}

export function getDateRange(data: GetPublisherRevenueReportQueryData): { from: string; to: string } {
	const to = data.to ?? dateString(new Date());
	const fromDate = dateValue(to);
	fromDate.setUTCDate(fromDate.getUTCDate() - 29);
	const from = data.from ?? dateString(fromDate);

	if (from > to) {
		throw new BadRequestException('The start date must be on or before the end date.');
	}

	return { from, to };
}

export function publisherReportScope(data: GetPublisherRevenueReportQueryData): string {
	const sectionOnly = data.scope === 'section';
	return `
				report_bounds AS (SELECT ?::date AS from_date, ?::date AS to_date),
				report_games AS (
					SELECT game.id, game.title, publisher.id AS publisher_id, publisher.name AS publisher_name
					FROM game
					JOIN publisher ON publisher.id = game.publisher_id
					WHERE EXISTS (
						SELECT 1 FROM publisher_member
						WHERE publisher_member.publisher_id = publisher.id AND publisher_member.user_id = ?
					)
					${data.gameId ? 'AND game.id = ?' : ''}
					${sectionOnly ? `AND EXISTS (
						SELECT 1 FROM game_version AS version
						JOIN section_game_listing AS listing ON listing.game_version_id = version.id
						WHERE version.game_id = game.id
					)` : ''}
				),
	`;
}

@Injectable()
export class GetPublisherRevenueReportQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async hasAccess(userId: string): Promise<boolean> {
		const memberCount = await this.entityManager.count(PublisherMember, { user: userId });
		return memberCount > 0;
	}

	async execute(
		userId: string,
		data: GetPublisherRevenueReportQueryData = {},
	): Promise<GetPublisherRevenueReportQueryResult> {
		const { from, to } = getDateRange(data);
		const interval = data.interval ?? PublisherRevenueInterval.DAY;
		const dateTruncUnit = dateTruncUnitByInterval[interval];
		const sectionOnly = data.scope === 'section';
		const revenueCte = createAcquisitionRevenueCte(`
				${publisherReportScope(data)}
				report_versions AS (
					SELECT game_version.id, game_version.game_id
					FROM game_version JOIN report_games ON report_games.id = game_version.game_id
				),
				report_listings AS (
					SELECT listing.id FROM section_game_listing AS listing
					JOIN report_versions ON report_versions.id = listing.game_version_id
				),
		`);
		const [report] = await this.entityManager.execute<{
			reportList: PublisherRevenueReportRawRow[];
			timeSeriesList: PublisherRevenueTimeSeriesRawRow[];
		}[]>(`
			${revenueCte},
			report_revenue AS (
				SELECT revenue.*
				FROM acquisition_revenue AS revenue CROSS JOIN report_bounds
				WHERE revenue.created_at >= (report_bounds.from_date::timestamp AT TIME ZONE 'UTC')
					AND revenue.created_at < ((report_bounds.to_date + interval '1 day') AT TIME ZONE 'UTC')
					${sectionOnly ? 'AND revenue.section_game_listing_id IS NOT NULL' : ''}
			), per_game AS (
				SELECT
					game.publisher_id AS "publisherId",
					game.publisher_name AS "publisherName",
					game.id AS "gameId",
					game.title AS "gameTitle",
					COALESCE(revenue.currency, 'USD') AS currency,
					COALESCE(SUM(revenue.paid_acquisition_count), 0)::text AS "paidAcquisitionCount",
					COALESCE(SUM(revenue.student_amount), 0)::text AS "paidSalesMinorUnitAmount",
					COALESCE(SUM(revenue.institution_amount), 0)::text AS "institutionRevenueMinorUnitAmount",
					COALESCE(SUM(revenue.institution_license_count), 0)::text AS "institutionFundedLicenseCount"
				FROM report_games AS game
				LEFT JOIN report_versions AS version ON version.game_id = game.id
				LEFT JOIN report_revenue AS revenue ON revenue.game_version_id = version.id
				GROUP BY game.publisher_id, game.publisher_name, game.id, game.title, COALESCE(revenue.currency, 'USD')
			), time_series AS (
				SELECT
					to_char(date_trunc('${dateTruncUnit}', revenue.created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS "bucketStartAt",
					revenue.currency,
					SUM(revenue.paid_acquisition_count)::text AS "paidAcquisitionCount",
					SUM(revenue.student_amount)::text AS "paidSalesMinorUnitAmount",
					SUM(revenue.institution_amount)::text AS "institutionRevenueMinorUnitAmount"
				FROM report_revenue AS revenue
				WHERE revenue.paid_acquisition_count > 0 OR revenue.institution_amount > 0
				GROUP BY "bucketStartAt", revenue.currency
			)
			SELECT
				COALESCE((SELECT jsonb_agg(per_game ORDER BY "publisherName", "gameTitle", currency, "gameId") FROM per_game), '[]') AS "reportList",
				COALESCE((SELECT jsonb_agg(time_series ORDER BY "bucketStartAt", currency) FROM time_series), '[]') AS "timeSeriesList"
		`, [from, to, userId, ...(data.gameId ? [data.gameId] : [])]);

		return {
			from,
			interval,
			reportList: report.reportList.map((row) => ({
				currency: row.currency,
				gameId: row.gameId,
				gameTitle: row.gameTitle,
				institutionFundedLicenseCount: numberValue(row.institutionFundedLicenseCount),
				paidAcquisitionCount: numberValue(row.paidAcquisitionCount),
				paidSalesMinorUnitAmount: numberValue(row.paidSalesMinorUnitAmount),
				institutionRevenueMinorUnitAmount: numberValue(row.institutionRevenueMinorUnitAmount),
				publisherId: row.publisherId,
				publisherName: row.publisherName,
			})),
			timeSeriesList: report.timeSeriesList.map((row) => ({
				bucketStartAt: row.bucketStartAt,
				currency: row.currency,
				paidAcquisitionCount: numberValue(row.paidAcquisitionCount),
				paidSalesMinorUnitAmount: numberValue(row.paidSalesMinorUnitAmount),
				institutionRevenueMinorUnitAmount: numberValue(row.institutionRevenueMinorUnitAmount),
			})),
			to,
		};
	}

}