import {
	Body,
	Controller,
	Get,
	NotFoundException,
	Param,
	ParseUUIDPipe,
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
import { CreateSupportTicketCommand } from '../../core/feature/support/command/create.support.ticket.command';
import { GetSupportTicketListQuery } from '../../core/feature/support/query/get.support.ticket.list.query';
import { GetSupportTicketQuery } from '../../core/feature/support/query/get.support.ticket.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import {
	CreateSupportTicketMessageRequestDto,
	CreateSupportTicketRequestDto,
	SupportTicketDetailResponseDto,
	SupportTicketListResponseDto,
	UserSupportTicketListQueryDto,
} from '../support/support.dto';

@ApiTags('User Support')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard)
@Controller('api/v1/user/me/support-tickets')
export class UserSupportController {

	constructor(
		private readonly createSupportTicketCommand: CreateSupportTicketCommand,
		private readonly addSupportTicketMessageCommand: AddSupportTicketMessageCommand,
		private readonly getSupportTicketListQuery: GetSupportTicketListQuery,
		private readonly getSupportTicketQuery: GetSupportTicketQuery,
	) {}

	@Get()
	@ApiOkResponse({ type: SupportTicketListResponseDto })
	async getTicketList(
		@AuthSession() session: AuthSessionData,
		@Query() query: UserSupportTicketListQueryDto,
	): Promise<SupportTicketListResponseDto> {
		const result = await this.getSupportTicketListQuery.executeForRequester(session.user.id, query);
		return SupportTicketListResponseDto.fromEntities(result.itemList, false, result.total);
	}

	@Post()
	@ApiCreatedResponse({ type: SupportTicketDetailResponseDto })
	async createTicket(
		@AuthSession() session: AuthSessionData,
		@Body() body: CreateSupportTicketRequestDto,
	): Promise<SupportTicketDetailResponseDto> {
		const ticketId = await this.createSupportTicketCommand.execute({ ...body, requesterId: session.user.id });
		const detail = await this.getSupportTicketQuery.executeForRequester(ticketId, session.user.id);
		if (!detail) {
			throw new NotFoundException('Support ticket not found.');
		}
		return SupportTicketDetailResponseDto.fromDetail(detail, false);
	}

	@Get(':ticketId')
	@ApiOkResponse({ type: SupportTicketDetailResponseDto })
	async getTicket(
		@AuthSession() session: AuthSessionData,
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
	): Promise<SupportTicketDetailResponseDto> {
		const detail = await this.getSupportTicketQuery.executeForRequester(ticketId, session.user.id);
		if (!detail) {
			throw new NotFoundException('Support ticket not found.');
		}
		return SupportTicketDetailResponseDto.fromDetail(detail, false);
	}

	@Post(':ticketId/messages')
	@ApiCreatedResponse({ type: SupportTicketDetailResponseDto })
	async addMessage(
		@AuthSession() session: AuthSessionData,
		@Param('ticketId', ParseUUIDPipe) ticketId: string,
		@Body() body: CreateSupportTicketMessageRequestDto,
	): Promise<SupportTicketDetailResponseDto> {
		await this.addSupportTicketMessageCommand.execute({
			authorId: session.user.id,
			body: body.body,
			isAdmin: false,
			ticketId,
		});
		const detail = await this.getSupportTicketQuery.executeForRequester(ticketId, session.user.id);
		if (!detail) {
			throw new NotFoundException('Support ticket not found.');
		}
		return SupportTicketDetailResponseDto.fromDetail(detail, false);
	}

}