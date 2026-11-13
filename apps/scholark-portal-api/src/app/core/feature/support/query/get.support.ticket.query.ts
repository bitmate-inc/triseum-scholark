import { Injectable } from '@nestjs/common';

import { SupportMessage } from '../model/support.message.entity';
import { SupportTicket } from '../model/support.ticket.entity';
import { SupportTicketEvent } from '../model/support.ticket.event.entity';
import { SupportMessageRepository } from '../repository/support.message.repository';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';

export interface SupportTicketDetail {
	ticket: SupportTicket;
	messageList: SupportMessage[];
	eventList: SupportTicketEvent[];
}

@Injectable()
export class GetSupportTicketQuery {

	constructor(
		private readonly supportTicketRepository: SupportTicketRepository,
		private readonly supportMessageRepository: SupportMessageRepository,
		private readonly supportTicketEventRepository: SupportTicketEventRepository,
	) {}

	async executeForRequester(ticketId: string, requesterId: string): Promise<SupportTicketDetail | undefined> {
		const ticket = await this.supportTicketRepository.findForRequester(ticketId, requesterId);
		if (!ticket) {
			return undefined;
		}

		const messageList = await this.supportMessageRepository.findPublicByTicket(ticket.id!);
		return { eventList: [], messageList, ticket };
	}

	async executeForAdmin(ticketId: string): Promise<SupportTicketDetail | undefined> {
		const ticket = await this.supportTicketRepository.findForAdmin(ticketId);
		if (!ticket) {
			return undefined;
		}

		const [messageList, eventList] = await Promise.all([
			this.supportMessageRepository.findAllByTicket(ticket.id!),
			this.supportTicketEventRepository.findAllByTicket(ticket.id!),
		]);
		return { eventList, messageList, ticket };
	}

}