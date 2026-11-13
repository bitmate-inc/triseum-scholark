import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { SupportMessage, SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicket } from '../model/support.ticket.entity';
import { SupportTicketEvent } from '../model/support.ticket.event.entity';

export interface SupportTicketDetail {
	ticket: SupportTicket;
	messageList: SupportMessage[];
	eventList: SupportTicketEvent[];
}

@Injectable()
export class GetSupportTicketQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async executeForRequester(ticketId: string, requesterId: string): Promise<SupportTicketDetail | undefined> {
		const ticket = await this.entityManager.findOne(
			SupportTicket,
			{ id: ticketId, requester: requesterId },
			{ populate: ['institution', 'course', 'gameVersion.game'] },
		);
		if (!ticket) {
			return undefined;
		}

		const messageList = await this.entityManager.find(
			SupportMessage,
			{ ticket: ticket.id, visibility: SupportMessageVisibility.PUBLIC },
			{ orderBy: { createdAt: 'asc' }, populate: ['author'] },
		);
		return { eventList: [], messageList, ticket };
	}

	async executeForAdmin(ticketId: string): Promise<SupportTicketDetail | undefined> {
		const ticket = await this.entityManager.findOne(
			SupportTicket,
			{ id: ticketId },
			{ populate: ['requester', 'institution', 'course', 'gameVersion.game'] },
		);
		if (!ticket) {
			return undefined;
		}

		const [messageList, eventList] = await Promise.all([
			this.entityManager.find(
				SupportMessage,
				{ ticket: ticket.id },
				{ orderBy: { createdAt: 'asc' }, populate: ['author'] },
			),
			this.entityManager.find(
				SupportTicketEvent,
				{ ticket: ticket.id },
				{ orderBy: { createdAt: 'asc' }, populate: ['actor'] },
			),
		]);
		return { eventList, messageList, ticket };
	}

}