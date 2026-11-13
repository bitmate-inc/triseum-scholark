import {
	ForbiddenException,
	Injectable,
	NotFoundException,
	UnprocessableEntityException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportMessageRepository } from '../repository/support.message.repository';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';

export interface AddSupportTicketMessageCommandData {
	ticketId: string;
	authorId: string;
	body: string;
	isAdmin: boolean;
	visibility?: SupportMessageVisibility;
}

@Injectable()
export class AddSupportTicketMessageCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly supportTicketRepository: SupportTicketRepository,
		private readonly supportMessageRepository: SupportMessageRepository,
		private readonly supportTicketEventRepository: SupportTicketEventRepository,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(data: AddSupportTicketMessageCommandData): Promise<void> {
		const body = data.body.trim();
		if (!body) {
			throw new UnprocessableEntityException('Message is required.');
		}
		if (!data.isAdmin && data.visibility === SupportMessageVisibility.PRIVATE_NOTE) {
			throw new ForbiddenException();
		}

		await this.unitOfWork.transactional(async () => {
			const ticket = await this.supportTicketRepository.findForUpdate(data.ticketId);
			if (!ticket) {
				throw new NotFoundException('Support ticket not found.');
			}
			if (!data.isAdmin && ticket.requester.id !== data.authorId) {
				throw new NotFoundException('Support ticket not found.');
			}

			const author = ticket.requester.id === data.authorId
				? ticket.requester
				: await this.userRepository.findOneBy({ id: data.authorId });
			if (!author) {
				throw new NotFoundException('Message author not found.');
			}

			const previousStatus = ticket.status;
			if (!data.isAdmin && ticket.status === SupportTicketStatus.RESOLVED) {
				ticket.status = SupportTicketStatus.OPEN;
				const reopenedEvent = this.supportTicketEventRepository.create({
					actor: author,
					eventType: SupportTicketEventType.STATUS_CHANGED,
					newValue: SupportTicketStatus.OPEN,
					previousValue: previousStatus,
					ticket,
				});
				await this.supportTicketEventRepository.save(reopenedEvent);
			}

			const message = this.supportMessageRepository.create({
				author,
				body,
				ticket,
				visibility: data.isAdmin ? data.visibility ?? SupportMessageVisibility.PUBLIC : SupportMessageVisibility.PUBLIC,
			});
			ticket.lastActivityAt = new Date();
			await this.supportTicketRepository.save(ticket);
			await this.supportMessageRepository.save(message);
		});
	}

}