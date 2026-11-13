import { Injectable, NotFoundException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';

@Injectable()
export class ChangeSupportTicketStatusCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly supportTicketRepository: SupportTicketRepository,
		private readonly supportTicketEventRepository: SupportTicketEventRepository,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(ticketId: string, actorId: string, status: SupportTicketStatus): Promise<void> {
		await this.unitOfWork.transactional(async () => {
			const ticket = await this.supportTicketRepository.findForUpdate(ticketId);
			if (!ticket) {
				throw new NotFoundException('Support ticket not found.');
			}

			const actor = await this.userRepository.findOneBy({ id: actorId });
			if (!actor) {
				throw new NotFoundException('Ticket actor not found.');
			}
			if (ticket.status === status) {
				return;
			}

			const previousStatus = ticket.status;
			ticket.status = status;
			ticket.lastActivityAt = new Date();
			const event = this.supportTicketEventRepository.create({
				actor,
				eventType: SupportTicketEventType.STATUS_CHANGED,
				newValue: status,
				previousValue: previousStatus,
				ticket,
			});
			await this.supportTicketRepository.save(ticket);
			await this.supportTicketEventRepository.save(event);
		});
	}

}