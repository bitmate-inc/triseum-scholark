import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable, NotFoundException } from '@nestjs/common';

import { User } from '../../user/model/user.entity';
import { SupportTicket, SupportTicketUrgency } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';

@Injectable()
export class ChangeSupportTicketUrgencyCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(ticketId: string, actorId: string, urgency: SupportTicketUrgency): Promise<void> {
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
			if (ticket.urgency === urgency) {
				return;
			}

			const previousUrgency = ticket.urgency;
			ticket.urgency = urgency;
			ticket.lastActivityAt = new Date();
			const event = transactionalEntityManager.create(SupportTicketEvent, {
				actor,
				eventType: SupportTicketEventType.URGENCY_CHANGED,
				newValue: urgency,
				previousValue: previousUrgency,
				ticket,
			});
			transactionalEntityManager.persist(ticket);
			transactionalEntityManager.persist(event);
			await transactionalEntityManager.flush();
		});
	}

}