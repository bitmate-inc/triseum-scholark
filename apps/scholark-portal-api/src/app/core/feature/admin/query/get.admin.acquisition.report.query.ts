import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { BadRequestException, Injectable } from '@nestjs/common';

import { GameAcquisition } from '../../acquisition/model/game.acquisition.entity';
import { acquisitionRevenueCte } from '../../acquisition/query/acquisition.revenue.sql';

export interface GetAdminAcquisitionReportQueryData {
	from?: string;
	to?: string;
}

export interface PublisherAcquisitionReportItem {
	institutionRevenueMinorUnitAmount: number;
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
}

export interface InstitutionLicenseReportItem {
	institutionRevenueMinorUnitAmount: number;
	currency?: string;
	activeLicenseCount: number;
	sectionId: string;
	sectionName: string;
	codeIssuedCount: number;
	codeRedemptionCount: number;
	expiredLicenseCount: number;
	gameTitle: string;
	includedLicenseQuantity?: number;
	institutionFundedLicenseCount: number;
	institutionId: string;
	institutionName: string;
	listingId: string;
	publisherName: string;
	publisherVersion: string;
	supportedUntil?: string;
	scheduledLicenseCount: number;
	uniqueCodeRedeemerCount: number;
	uniqueLicenseeCount: number;
}

export interface GetAdminAcquisitionReportQueryResult {
	institutionReportList: InstitutionLicenseReportItem[];
	publisherReportList: PublisherAcquisitionReportItem[];
}

interface DateRangeFilter {
	clause: string;
	parameterList: string[];
}

type RawNumber = number | string | null | undefined;

interface PublisherReportRawRow extends Omit<PublisherAcquisitionReportItem,
	'institutionFundedLicenseCount' | 'paidAcquisitionCount' | 'paidSalesMinorUnitAmount' | 'institutionRevenueMinorUnitAmount'> {
	institutionFundedLicenseCount: RawNumber;
	paidAcquisitionCount: RawNumber;
	paidSalesMinorUnitAmount: RawNumber;
	institutionRevenueMinorUnitAmount: RawNumber;
}

interface InstitutionReportRawRow extends Omit<InstitutionLicenseReportItem,
	'activeLicenseCount' | 'codeIssuedCount' | 'codeRedemptionCount' | 'expiredLicenseCount' | 'includedLicenseQuantity'
	| 'institutionRevenueMinorUnitAmount' | 'institutionFundedLicenseCount' | 'scheduledLicenseCount' | 'uniqueCodeRedeemerCount' | 'uniqueLicenseeCount'> {
	activeLicenseCount: RawNumber;
	institutionRevenueMinorUnitAmount: RawNumber;
	codeIssuedCount: RawNumber;
	codeRedemptionCount: RawNumber;
	expiredLicenseCount: RawNumber;
	includedLicenseQuantity: RawNumber;
	institutionFundedLicenseCount: RawNumber;
	scheduledLicenseCount: RawNumber;
	uniqueCodeRedeemerCount: RawNumber;
	uniqueLicenseeCount: RawNumber;
}

function createDateRangeFilter(column: string, data: GetAdminAcquisitionReportQueryData): DateRangeFilter {
	const conditionList: string[] = [];
	const parameterList: string[] = [];

	if (data.from) {
		conditionList.push(`${column} >= (?::date::timestamp AT TIME ZONE 'UTC')`);
		parameterList.push(data.from);
	}
	if (data.to) {
		conditionList.push(`${column} < ((?::date + interval '1 day') AT TIME ZONE 'UTC')`);
		parameterList.push(data.to);
	}

	return {
		clause: conditionList.length > 0 ? ` AND ${conditionList.join(' AND ')}` : '',
		parameterList,
	};
}

function numberValue(value: RawNumber): number {
	return Number(value ?? 0);
}

@Injectable()
export class GetAdminAcquisitionReportQuery {

	constructor(
		@InjectRepository(GameAcquisition)
		private readonly acquisitionRepository: EntityRepository<GameAcquisition>,
	) {}

	async execute(data: GetAdminAcquisitionReportQueryData = {}): Promise<GetAdminAcquisitionReportQueryResult> {
		if (data.from && data.to && new Date(data.from) > new Date(data.to)) {
			throw new BadRequestException('The start date must be on or before the end date.');
		}

		const revenueDateFilter = createDateRangeFilter('revenue.created_at', data);
		const licenseDateFilter = createDateRangeFilter('acquisition.created_at', data);
		const codeCreatedDateFilter = createDateRangeFilter('acquisition_code.created_at', data);
		const redemptionDateFilter = createDateRangeFilter('redemption.redeemed_at', data);
		const connection = this.acquisitionRepository.getEntityManager().getConnection();

		const publisherReportRawList = await connection.execute<PublisherReportRawRow[]>(`
			${acquisitionRevenueCte}
			SELECT
				publisher.id AS "publisherId",
				publisher.name AS "publisherName",
				game.id AS "gameId",
				game.title AS "gameTitle",
				revenue.currency,
				SUM(revenue.paid_acquisition_count)::int AS "paidAcquisitionCount",
				SUM(revenue.student_amount)::text AS "paidSalesMinorUnitAmount",
				SUM(revenue.institution_amount)::text AS "institutionRevenueMinorUnitAmount",
				SUM(revenue.institution_license_count)::int AS "institutionFundedLicenseCount"
			FROM acquisition_revenue AS revenue
			INNER JOIN game_version ON game_version.id = revenue.game_version_id
			INNER JOIN game ON game.id = game_version.game_id
			INNER JOIN publisher ON publisher.id = game.publisher_id
			WHERE TRUE${revenueDateFilter.clause}
			GROUP BY publisher.id, publisher.name, game.id, game.title, revenue.currency
			ORDER BY publisher.name ASC, game.title ASC, revenue.currency ASC
		`, revenueDateFilter.parameterList);

		const institutionReportRawList = await connection.execute<InstitutionReportRawRow[]>(`
			${acquisitionRevenueCte}, institution_revenue AS (
				SELECT revenue.section_game_listing_id AS listing_id, SUM(revenue.institution_amount) AS amount
				FROM acquisition_revenue AS revenue
				WHERE revenue.institution_amount > 0${revenueDateFilter.clause}
				GROUP BY revenue.section_game_listing_id
			), license_metrics AS (
				SELECT
					acquisition.section_game_listing_id AS listing_id,
					(COUNT(*) FILTER (WHERE TRUE))::int AS license_count,
					(COUNT(DISTINCT acquisition.user_id))::int AS unique_licensee_count,
					(COUNT(*) FILTER (WHERE license.start_at <= now() AND license.end_at > now()))::int AS active_license_count,
					(COUNT(*) FILTER (WHERE license.start_at > now()))::int AS scheduled_license_count,
					(COUNT(*) FILTER (WHERE license.end_at <= now()))::int AS expired_license_count
				FROM game_acquisition AS acquisition
				INNER JOIN game_license AS license ON license.id = acquisition.license_id
				WHERE acquisition.mechanism = 'institution_funded'
					AND acquisition.section_game_listing_id IS NOT NULL${licenseDateFilter.clause}
				GROUP BY acquisition.section_game_listing_id
			), code_metrics AS (
				SELECT
					acquisition_code.section_game_listing_id AS listing_id,
					(COUNT(DISTINCT acquisition_code.id) FILTER (WHERE TRUE${codeCreatedDateFilter.clause}))::int AS code_issued_count,
					(COUNT(redemption.id) FILTER (WHERE redemption.id IS NOT NULL${redemptionDateFilter.clause}))::int AS code_redemption_count,
					(COUNT(DISTINCT redemption.redeemed_by_id) FILTER (WHERE redemption.id IS NOT NULL${redemptionDateFilter.clause}))::int AS unique_code_redeemer_count
				FROM acquisition_code
				LEFT JOIN acquisition_code_redemption AS redemption ON redemption.acquisition_code_id = acquisition_code.id
				WHERE acquisition_code.section_game_listing_id IS NOT NULL
				GROUP BY acquisition_code.section_game_listing_id
			)
			SELECT
				institution.id AS "institutionId",
				institution.name AS "institutionName",
				section.id AS "sectionId",
				section.name AS "sectionName",
				section_game_listing.id AS "listingId",
				game.title AS "gameTitle",
				publisher.name AS "publisherName",
				game_version.publisher_version AS "publisherVersion",
				game_version.supported_until::text AS "supportedUntil",
				section_game_listing.included_license_quantity AS "includedLicenseQuantity",
				section_game_listing.included_license_price_currency AS currency,
				COALESCE(institution_revenue.amount, 0)::text AS "institutionRevenueMinorUnitAmount",
				COALESCE(license_metrics.license_count, 0)::int AS "institutionFundedLicenseCount",
				COALESCE(license_metrics.unique_licensee_count, 0)::int AS "uniqueLicenseeCount",
				COALESCE(license_metrics.active_license_count, 0)::int AS "activeLicenseCount",
				COALESCE(license_metrics.scheduled_license_count, 0)::int AS "scheduledLicenseCount",
				COALESCE(license_metrics.expired_license_count, 0)::int AS "expiredLicenseCount",
				COALESCE(code_metrics.code_issued_count, 0)::int AS "codeIssuedCount",
				COALESCE(code_metrics.code_redemption_count, 0)::int AS "codeRedemptionCount",
				COALESCE(code_metrics.unique_code_redeemer_count, 0)::int AS "uniqueCodeRedeemerCount"
			FROM section_game_listing
			INNER JOIN section ON section.id = section_game_listing.section_id
			INNER JOIN institution ON institution.id = section.institution_id
			INNER JOIN game_version ON game_version.id = section_game_listing.game_version_id
			INNER JOIN game ON game.id = game_version.game_id
			INNER JOIN publisher ON publisher.id = game.publisher_id
			LEFT JOIN institution_revenue ON institution_revenue.listing_id = section_game_listing.id
			LEFT JOIN license_metrics ON license_metrics.listing_id = section_game_listing.id
			LEFT JOIN code_metrics ON code_metrics.listing_id = section_game_listing.id
			WHERE section_game_listing.designated_payor = 'institution'
			ORDER BY institution.name ASC, section.name ASC, game.title ASC
		`, [
			...revenueDateFilter.parameterList,
			...licenseDateFilter.parameterList,
			...codeCreatedDateFilter.parameterList,
			...redemptionDateFilter.parameterList,
			...redemptionDateFilter.parameterList,
		]);

		return {
			institutionReportList: institutionReportRawList.map((row) => ({
				activeLicenseCount: numberValue(row.activeLicenseCount),
				currency: row.currency ?? undefined,
				sectionId: row.sectionId,
				sectionName: row.sectionName,
				codeIssuedCount: numberValue(row.codeIssuedCount),
				codeRedemptionCount: numberValue(row.codeRedemptionCount),
				expiredLicenseCount: numberValue(row.expiredLicenseCount),
				gameTitle: row.gameTitle,
				includedLicenseQuantity: row.includedLicenseQuantity == null ? undefined : numberValue(row.includedLicenseQuantity),
				institutionFundedLicenseCount: numberValue(row.institutionFundedLicenseCount),
				institutionRevenueMinorUnitAmount: numberValue(row.institutionRevenueMinorUnitAmount),
				institutionId: row.institutionId,
				institutionName: row.institutionName,
				listingId: row.listingId,
				publisherName: row.publisherName,
				publisherVersion: row.publisherVersion,
				supportedUntil: row.supportedUntil ?? undefined,
				scheduledLicenseCount: numberValue(row.scheduledLicenseCount),
				uniqueCodeRedeemerCount: numberValue(row.uniqueCodeRedeemerCount),
				uniqueLicenseeCount: numberValue(row.uniqueLicenseeCount),
			})),
			publisherReportList: publisherReportRawList.map((row) => ({
				currency: row.currency,
				gameId: row.gameId,
				gameTitle: row.gameTitle,
				institutionFundedLicenseCount: numberValue(row.institutionFundedLicenseCount),
				institutionRevenueMinorUnitAmount: numberValue(row.institutionRevenueMinorUnitAmount),
				paidAcquisitionCount: numberValue(row.paidAcquisitionCount),
				paidSalesMinorUnitAmount: numberValue(row.paidSalesMinorUnitAmount),
				publisherId: row.publisherId,
				publisherName: row.publisherName,
			})),
		};
	}

}