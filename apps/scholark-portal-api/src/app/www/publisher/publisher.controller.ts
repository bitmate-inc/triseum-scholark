import {
	Controller,
	Get,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiCookieAuth,
	ApiForbiddenResponse,
	ApiOkResponse,
	ApiTags,
} from '@nestjs/swagger';

import { GetPublisherRevenueReportQuery } from '../../core/feature/publisher/query/get.publisher.revenue.report.query';
import { GetPublisherUsageReportQuery } from '../../core/feature/publisher/query/get.publisher.usage.report.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { PublisherAuthGuard } from './publisher.auth.guard';
import {
	GetPublisherRevenueReportQueryDto,
	PublisherRevenueReportResponseDto,
	PublisherUsageReportResponseDto
} from './publisher.dto';

@ApiTags('Publisher Portal')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'A publisher account is required' })
@UseGuards(SessionAuthGuard, PublisherAuthGuard)
@Controller('api/v1/publisher/me')
export class PublisherController {

	constructor(
		private readonly getPublisherRevenueReportQuery: GetPublisherRevenueReportQuery,
		private readonly getPublisherUsageReportQuery: GetPublisherUsageReportQuery,
	) {}

	@Get('usage')
	@ApiOkResponse({ type: PublisherUsageReportResponseDto })
	async getUsage(
		@AuthSession() session: AuthSessionData,
		@Query() query: GetPublisherRevenueReportQueryDto,
	): Promise<PublisherUsageReportResponseDto> {
		return this.getPublisherUsageReportQuery.execute(session.user.id, query);
	}

	@Get('revenue')
	@ApiOkResponse({ type: PublisherRevenueReportResponseDto })
	async getRevenue(
		@AuthSession() session: AuthSessionData,
		@Query() query: GetPublisherRevenueReportQueryDto,
	): Promise<PublisherRevenueReportResponseDto> {
		const result = await this.getPublisherRevenueReportQuery.execute(session.user.id, query);
		return PublisherRevenueReportResponseDto.fromQueryResult(result);
	}

}