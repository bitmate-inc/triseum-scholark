import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	ForbiddenException,
	Injectable,
	NotFoundException,
	UnprocessableEntityException
} from '@nestjs/common';

import { User } from '../../user/model/user.entity';
import { SupportMessage, SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicket, SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';

export interface AddSupportTicketMessageCommandData {
	ticketId: string;
	authorId: string;
	body: string;
	isAdmin: boolean;
	visibility?: SupportMessageVisibility;
}

@Injectable()
export class AddSupportTicketMessageCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(data: AddSupportTicketMessageCommandData): Promise<void> {
		const body = data.body.trim();
		if (!body) {
			throw new UnprocessableEntityException('Message is required.');
		}
		if (!data.isAdmin && data.visibility === SupportMessageVisibility.PRIVATE_NOTE) {
			throw new ForbiddenException();
		}

		await this.entityManager.transactional(async (transactionalEntityManager) => {
			const ticket = await transactionalEntityManager.findOne(
				SupportTicket,
				{ id: data.ticketId },
				{ lockMode: LockMode.PESSIMISTIC_WRITE },
			);
			if (!ticket) {
				throw new NotFoundException('Support ticket not found.');
			}
			if (!data.isAdmin && ticket.requester.id !== data.authorId) {
				throw new NotFoundException('Support ticket not found.');
			}

			const author = ticket.requester.id === data.authorId
				? ticket.requester
				: await transactionalEntityManager.findOne(User, { id: data.authorId });
			if (!author) {
				throw new NotFoundException('Message author not found.');
			}

			const previousStatus = ticket.status;
			if (!data.isAdmin && ticket.status === SupportTicketStatus.RESOLVED) {
				ticket.status = SupportTicketStatus.OPEN;
				const reopenedEvent = transactionalEntityManager.create(SupportTicketEvent, {
					actor: author,
					eventType: SupportTicketEventType.STATUS_CHANGED,
					newValue: SupportTicketStatus.OPEN,
					previousValue: previousStatus,
					ticket,
				});
				transactionalEntityManager.persist(reopenedEvent);
			}

			const message = transactionalEntityManager.create(SupportMessage, {
				author,
				body,
				ticket,
				visibility: data.isAdmin ? data.visibility ?? SupportMessageVisibility.PUBLIC : SupportMessageVisibility.PUBLIC,
			});
			ticket.lastActivityAt = new Date();
			transactionalEntityManager.persist(ticket);
			transactionalEntityManager.persist(message);
			await transactionalEntityManager.flush();
		});
	}

}