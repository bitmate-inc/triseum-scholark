import {
	Body,
	Controller,
	Get,
	Header,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiBadRequestResponse,
	ApiConflictResponse,
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiForbiddenResponse,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
} from '@nestjs/swagger';

import { CreateAdminAcquisitionCodesCommand } from '../../core/feature/admin/command/create.admin.acquisition.codes.command';
import { RevokeAdminAcquisitionCodeCommand } from '../../core/feature/admin/command/revoke.admin.acquisition.code.command';
import { GetAdminAcquisitionCodeListQuery } from '../../core/feature/admin/query/get.admin.acquisition.code.list.query';
import { GetAdminAcquisitionReportQuery } from '../../core/feature/admin/query/get.admin.acquisition.report.query';
import {
	GetAdminAcquisitionListQuery,
	GetAdminLicenseListQuery,
	GetAdminPaymentAttemptListQuery
} from '../../core/feature/admin/query/get.admin.billing.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import {
	AdminAcquisitionCodeListItemResponseDto,
	CreateAdminAcquisitionCodesResponseDto,
	GetAdminAcquisitionCodeListQueryDto,
	GetAdminAcquisitionCodeListResponseDto
} from './admin.acquisition-code.dto';
import { CreateAdminAcquisitionCodesRequestDto , RevokeAdminAcquisitionCodeRequestDto } from './admin.acquisition-code.mutation.dto';
import { GetAdminAcquisitionReportQueryDto, GetAdminAcquisitionReportResponseDto } from './admin.acquisition-report.dto';
import { AdminAuthGuard } from './admin.auth.guard';
import {
	AdminPaymentAttemptDetailResponseDto,
	GetAdminAcquisitionDetailResponseDto,
	GetAdminAcquisitionListQueryDto,
	GetAdminAcquisitionListResponseDto,
	GetAdminLicenseListQueryDto,
	GetAdminLicenseListResponseDto,
	GetAdminPaymentAttemptListQueryDto,
	GetAdminPaymentAttemptListResponseDto,
} from './admin.billing.dto';

@ApiTags('Admin')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'An administrator account is required' })
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin')
export class AdminBillingController {

	constructor(
		private readonly createAdminAcquisitionCodesCommand: CreateAdminAcquisitionCodesCommand,
		private readonly revokeAdminAcquisitionCodeCommand: RevokeAdminAcquisitionCodeCommand,
		private readonly getAdminAcquisitionListQuery: GetAdminAcquisitionListQuery,
		private readonly getAdminAcquisitionReportQuery: GetAdminAcquisitionReportQuery,
		private readonly getAdminAcquisitionCodeListQuery: GetAdminAcquisitionCodeListQuery,
		private readonly getAdminLicenseListQuery: GetAdminLicenseListQuery,
		private readonly getAdminPaymentAttemptListQuery: GetAdminPaymentAttemptListQuery,
	) {}

	@Get('billing/acquisitions')
	@ApiOperation({ operationId: 'admin_getAcquisitionList', summary: 'List completed game acquisitions for portal administration' })
	@ApiOkResponse({ type: GetAdminAcquisitionListResponseDto })
	async getAcquisitionList(
		@Query() query: GetAdminAcquisitionListQueryDto,
	): Promise<GetAdminAcquisitionListResponseDto> {
		const result = await this.getAdminAcquisitionListQuery.execute({
			filterBy: { gameId: query.gameId, mechanism: query.mechanism, q: query.q, userId: query.userId },
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminAcquisitionListResponseDto.fromQueryResult(result);
	}

	@Get('billing/acquisition-report')
	@ApiOperation({ operationId: 'admin_getAcquisitionReport', summary: 'Report publisher sales and institution-funded license consumption' })
	@ApiOkResponse({ type: GetAdminAcquisitionReportResponseDto })
	@ApiBadRequestResponse({ description: 'The start date must be on or before the end date.' })
	async getAcquisitionReport(
		@Query() query: GetAdminAcquisitionReportQueryDto,
	): Promise<GetAdminAcquisitionReportResponseDto> {
		const result = await this.getAdminAcquisitionReportQuery.execute({ from: query.from, to: query.to });
		return GetAdminAcquisitionReportResponseDto.fromQueryResult(result);
	}

	@Get('billing/acquisitions/:id')
	@ApiOperation({ operationId: 'admin_getAcquisition', summary: 'Get an acquisition, its source, and audit timeline' })
	@ApiOkResponse({ type: GetAdminAcquisitionDetailResponseDto })
	@ApiNotFoundResponse({ description: 'Acquisition not found' })
	async getAcquisition(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetAdminAcquisitionDetailResponseDto> {
		const result = await this.getAdminAcquisitionListQuery.executeOne(id);
		if (!result.acquisition) {
			throw new NotFoundException('Acquisition not found.');
		}
		return GetAdminAcquisitionDetailResponseDto.fromQueryResult(result.acquisition, result.eventList);
	}

	@Get('billing/payment-attempts')
	@ApiOperation({ operationId: 'admin_getPaymentAttemptList', summary: 'List game payment attempts for portal administration' })
	@ApiOkResponse({ type: GetAdminPaymentAttemptListResponseDto })
	async getPaymentAttemptList(
		@Query() query: GetAdminPaymentAttemptListQueryDto,
	): Promise<GetAdminPaymentAttemptListResponseDto> {
		const result = await this.getAdminPaymentAttemptListQuery.execute({
			filterBy: { q: query.q, status: query.status },
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminPaymentAttemptListResponseDto.fromQueryResult(result);
	}

	@Get('billing/payment-attempts/:id')
	@ApiOkResponse({ type: AdminPaymentAttemptDetailResponseDto })
	@ApiNotFoundResponse({ description: 'Payment attempt not found.' })
	async getPaymentAttempt(@Param('id', ParseUUIDPipe) id: string): Promise<AdminPaymentAttemptDetailResponseDto> {
		const { paymentAttemptList, acquisitionByAttemptId } = await this.getAdminPaymentAttemptListQuery.execute({ filterBy: { id } });
		const attempt = paymentAttemptList[0];
		if (!attempt) throw new NotFoundException('Payment attempt not found.');
		return AdminPaymentAttemptDetailResponseDto.fromAttempt(attempt, acquisitionByAttemptId.get(id));
	}

	@Get('billing/licenses')
	@ApiOperation({ operationId: 'admin_getLicenseList', summary: 'List game licenses for portal administration' })
	@ApiOkResponse({ type: GetAdminLicenseListResponseDto })
	async getLicenseList(
		@Query() query: GetAdminLicenseListQueryDto,
	): Promise<GetAdminLicenseListResponseDto> {
		const result = await this.getAdminLicenseListQuery.execute({
			filterBy: { q: query.q, status: query.status },
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminLicenseListResponseDto.fromQueryResult(result);
	}

	@Get('billing/acquisition-codes')
	@Header('Cache-Control', 'no-store')
	@ApiOperation({ operationId: 'admin_getAcquisitionCodeList', summary: 'List institution acquisition codes and their redeemers for portal administration' })
	@ApiOkResponse({ type: GetAdminAcquisitionCodeListResponseDto })
	async getAcquisitionCodeList(
		@Query() query: GetAdminAcquisitionCodeListQueryDto,
	): Promise<GetAdminAcquisitionCodeListResponseDto> {
		const result = await this.getAdminAcquisitionCodeListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminAcquisitionCodeListResponseDto.fromQueryResult(result);
	}

	@Get('acquisition-codes/:id')
	@Header('Cache-Control', 'no-store')
	@ApiOperation({ operationId: 'admin_getAcquisitionCode', summary: 'Get an institution acquisition code and its redeemers for portal administration' })
	@ApiOkResponse({ type: AdminAcquisitionCodeListItemResponseDto })
	@ApiNotFoundResponse({ description: 'Acquisition code not found' })
	async getAcquisitionCode(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<AdminAcquisitionCodeListItemResponseDto> {
		const result = await this.getAdminAcquisitionCodeListQuery.execute({
			filterBy: { id },
			pagination: { limit: 1, offset: 0 },
		});
		const acquisitionCode = result.acquisitionCodeList[0];
		if (!acquisitionCode) {
			throw new NotFoundException('Acquisition code not found.');
		}

		return AdminAcquisitionCodeListItemResponseDto.fromEntity(
			acquisitionCode,
			result.redemptionListByCodeId.get(acquisitionCode.id!) ?? [],
			result.eventListByCodeId.get(acquisitionCode.id!) ?? [],
		);
	}

	@Post('acquisition-codes')
	@ApiOperation({ operationId: 'admin_createAcquisitionCodes', summary: 'Generate institution-funded acquisition codes for portal administration' })
	@ApiCreatedResponse({ type: CreateAdminAcquisitionCodesResponseDto })
	@ApiBadRequestResponse({ description: 'Codes require an institution-funded listing and a future expiry date' })
	async createAcquisitionCodes(
		@Body() body: CreateAdminAcquisitionCodesRequestDto,
		@AuthSession() session: AuthSessionData,
	): Promise<CreateAdminAcquisitionCodesResponseDto> {
		const codeList = await this.createAdminAcquisitionCodesCommand.execute(body, session.user.id);
		return { codeList };
	}

	@Patch('acquisition-codes/:id/revoke')
	@ApiOperation({ operationId: 'admin_revokeAcquisitionCode', summary: 'Revoke an unused acquisition code' })
	@ApiOkResponse({ description: 'The acquisition code was revoked.' })
	@ApiBadRequestResponse({ description: 'A non-empty reason is required.' })
	@ApiConflictResponse({ description: 'The acquisition code has already been revoked.' })
	@ApiNotFoundResponse({ description: 'Acquisition code not found.' })
	async revokeAcquisitionCode(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: RevokeAdminAcquisitionCodeRequestDto,
		@AuthSession() session: AuthSessionData,
	): Promise<void> {
		await this.revokeAdminAcquisitionCodeCommand.execute(id, session.user.id, body.reason);
	}

}
