import { Injectable, NotFoundException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportTicketUrgency } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';

@Injectable()
export class ChangeSupportTicketUrgencyCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly supportTicketRepository: SupportTicketRepository,
		private readonly supportTicketEventRepository: SupportTicketEventRepository,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(ticketId: string, actorId: string, urgency: SupportTicketUrgency): Promise<void> {
		await this.unitOfWork.transactional(async () => {
			const ticket = await this.supportTicketRepository.findForUpdate(ticketId);
			if (!ticket) {
				throw new NotFoundException('Support ticket not found.');
			}

			const actor = await this.userRepository.findOneBy({ id: actorId });
			if (!actor) {
				throw new NotFoundException('Ticket actor not found.');
			}
			if (ticket.urgency === urgency) {
				return;
			}

			const previousUrgency = ticket.urgency;
			ticket.urgency = urgency;
			ticket.lastActivityAt = new Date();
			const event = this.supportTicketEventRepository.create({
				actor,
				eventType: SupportTicketEventType.URGENCY_CHANGED,
				newValue: urgency,
				previousValue: previousUrgency,
				ticket,
			});
			await this.supportTicketRepository.save(ticket);
			await this.supportTicketEventRepository.save(event);
		});
	}

}