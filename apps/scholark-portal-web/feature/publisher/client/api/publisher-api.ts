import { api } from "../../../api/client/api/api-base";
import type { PublisherUsageReportResponseDto } from "../../../api/client/api/generated-api";

export type PublisherRevenueInterval = "day" | "week" | "month" | "year";

export type PublisherRevenueReportItem = {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	institutionRevenueMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
};

export type PublisherRevenueTimeSeriesItem = {
	bucketStartAt: string;
	currency: string;
	paidAcquisitionCount: number;
	paidSalesMinorUnitAmount: number;
	institutionRevenueMinorUnitAmount: number;
};

export type PublisherRevenueReportResponse = {
	gameId?: string;
	from: string;
	interval: PublisherRevenueInterval;
	reportList: PublisherRevenueReportItem[];
	timeSeriesList: PublisherRevenueTimeSeriesItem[];
	to: string;
};

type PublisherReportFilters = {
	from: string;
	to: string;
	interval: PublisherRevenueInterval;
	gameId?: string;
};

const publisherApi = api.injectEndpoints({
	endpoints: (build) => ({
		getPublisherUsageReport: build.query<PublisherUsageReportResponseDto & { gameId?: string }, PublisherReportFilters>({
			query: (filters) => ({
				url: "/api/v1/publisher/me/usage",
				params: { ...filters, scope: "section" },
			}),
			transformResponse: (response: PublisherUsageReportResponseDto, _meta, filters) => ({ ...response, gameId: filters.gameId }),
		}),
		getPublisherRevenueReport: build.query<
			PublisherRevenueReportResponse,
			PublisherReportFilters
		>({
			query: (filters) => ({
				url: "/api/v1/publisher/me/revenue",
				params: { ...filters, scope: "section" },
			}),
			transformResponse: (response: PublisherRevenueReportResponse, _meta, filters) => ({ ...response, gameId: filters.gameId }),
		}),
	}),
});

export const { useGetPublisherRevenueReportQuery, useGetPublisherUsageReportQuery } = publisherApi;
