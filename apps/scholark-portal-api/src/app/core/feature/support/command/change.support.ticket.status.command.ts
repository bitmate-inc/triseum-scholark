import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable, NotFoundException } from '@nestjs/common';

import { User } from '../../user/model/user.entity';
import { SupportTicket, SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';

@Injectable()
export class ChangeSupportTicketStatusCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(ticketId: string, actorId: string, status: SupportTicketStatus): Promise<void> {
		await this.entityManager.transactional(async (transactionalEntityManager) => {
			const ticket = await transactionalEntityManager.findOne(
				SupportTicket,
				{ id: ticketId },
				{ lockMode: LockMode.PESSIMISTIC_WRITE },
			);
			if (!ticket) {
				throw new NotFoundException('Support ticket not found.');
			}

			const actor = await transactionalEntityManager.findOne(User, { id: actorId });
			if (!actor) {
				throw new NotFoundException('Ticket actor not found.');
			}
			if (ticket.status === status) {
				return;
			}

			const previousStatus = ticket.status;
			ticket.status = status;
			ticket.lastActivityAt = new Date();
			const event = transactionalEntityManager.create(SupportTicketEvent, {
				actor,
				eventType: SupportTicketEventType.STATUS_CHANGED,
				newValue: status,
				previousValue: previousStatus,
				ticket,
			});
			transactionalEntityManager.persist(ticket);
			transactionalEntityManager.persist(event);
			await transactionalEntityManager.flush();
		});
	}

}