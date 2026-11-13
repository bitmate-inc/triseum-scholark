import {
	Body,
	Controller,
	Get,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiTags
} from '@nestjs/swagger';

import { AddSupportTicketMessageCommand } from '../../core/feature/support/command/add.support.ticket.message.command';
import { ChangeSupportTicketStatusCommand } from '../../core/feature/support/command/change.support.ticket.status.command';
import { ChangeSupportTicketUrgencyCommand } from '../../core/feature/support/command/change.support.ticket.urgency.command';
import { GetSupportTicketListQuery } from '../../core/feature/support/query/get.support.ticket.list.query';
import { GetSupportTicketQuery } from '../../core/feature/support/query/get.support.ticket.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import {
	AdminSupportTicketListQueryDto,
	CreateAdminSupportTicketMessageRequestDto,
	SupportTicketDetailResponseDto,
	SupportTicketListResponseDto,
	UpdateSupportTicketStatusRequestDto,
	UpdateSupportTicketUrgencyRequestDto,
} from '../support/support.dto';
import { AdminAuthGuard } from './admin.auth.guard';

@ApiTags('Admin Support')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin/support-tickets')
export class AdminSupportController {

	constructor(
		private readonly addSupportTicketMessageCommand: AddSupportTicketMessageCommand,
		private readonly changeSupportTicketStatusCommand: ChangeSupportTicketStatusCommand,
		private readonly changeSupportTicketUrgencyCommand: ChangeSupportTicketUrgencyCommand,
		private readonly getSupportTicketListQuery: GetSupportTicketListQuery,
		private readonly getSupportTicketQuery: GetSupportTicketQuery,
	) {}

	@Get()
	@ApiOkResponse({ type: SupportTicketListResponseDto })
	async getTicketList(@Query() query: AdminSupportTicketListQueryDto): Promise<SupportTicketListResponseDto> {
		const result = await this.getSupportTicketListQuery.executeForAdmin(query);
		return SupportTicketListResponseDto.fromEntities(result.itemList, true, result.total);
	}

	@Get(':ticketId')
	@ApiOkResponse({ type: SupportTicketDetailResponseDto })
	async getTicket(
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
	): Promise<SupportTicketDetailResponseDto> {
		return this.getAdminTicketDetail(ticketId);
	}

	@Post(':ticketId/messages')
	@ApiCreatedResponse({ type: SupportTicketDetailResponseDto })
	async addMessage(
		@AuthSession() session: AuthSessionData,
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
		@Body() body: CreateAdminSupportTicketMessageRequestDto,
	): Promise<SupportTicketDetailResponseDto> {
		await this.addSupportTicketMessageCommand.execute({
			authorId: session.user.id,
			body: body.body,
			isAdmin: true,
			ticketId,
			visibility: body.visibility,
		});
		return this.getAdminTicketDetail(ticketId);
	}

	@Patch(':ticketId/status')
	@ApiOkResponse({ type: SupportTicketDetailResponseDto })
	async updateStatus(
		@AuthSession() session: AuthSessionData,
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
		@Body() body: UpdateSupportTicketStatusRequestDto,
	): Promise<SupportTicketDetailResponseDto> {
		await this.changeSupportTicketStatusCommand.execute(ticketId, session.user.id, body.status);
		return this.getAdminTicketDetail(ticketId);
	}

	@Patch(':ticketId/urgency')
	@ApiOkResponse({ type: SupportTicketDetailResponseDto })
	async updateUrgency(
		@AuthSession() session: AuthSessionData,
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
		@Body() body: UpdateSupportTicketUrgencyRequestDto,
	): Promise<SupportTicketDetailResponseDto> {
		await this.changeSupportTicketUrgencyCommand.execute(ticketId, session.user.id, body.urgency);
		return this.getAdminTicketDetail(ticketId);
	}

	private async getAdminTicketDetail(ticketId: string): Promise<SupportTicketDetailResponseDto> {
		const detail = await this.getSupportTicketQuery.executeForAdmin(ticketId);
		if (!detail) {
			throw new NotFoundException('Support ticket not found.');
		}
		return SupportTicketDetailResponseDto.fromDetail(detail, true);
	}

}