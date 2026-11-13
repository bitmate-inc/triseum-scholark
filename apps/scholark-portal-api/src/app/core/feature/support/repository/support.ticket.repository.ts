import {
	EntityRepository,
	FilterQuery,
	LockMode
} from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SupportTicket } from '../model/support.ticket.entity';

@Injectable()
export class SupportTicketRepository extends MikroOrmEntityRepository<SupportTicket> {

	constructor(
		@InjectRepository(SupportTicket) repository: EntityRepository<SupportTicket>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SupportTicket, repository, transactionContext);
	}

	findForUpdate(ticketId: string): Promise<SupportTicket | undefined> {
		return this.findOneBy(
			{ id: ticketId },
			{ lockMode: LockMode.PESSIMISTIC_WRITE },
		);
	}

	findForRequester(ticketId: string, requesterId: string): Promise<SupportTicket | undefined> {
		return this.findOneBy(
			{ id: ticketId, requester: requesterId },
			{ relations: { course: true, gameVersion: { game: true }, institution: true } },
		);
	}

	findForAdmin(ticketId: string): Promise<SupportTicket | undefined> {
		return this.findOneBy(
			{ id: ticketId },
			{ relations: { course: true, gameVersion: { game: true }, institution: true, requester: true } },
		);
	}

	findRequesterPage(requesterId: string, limit: number, offset: number): Promise<[SupportTicket[], number]> {
		return this.repository.findAndCount(
			{ requester: requesterId },
			{
				limit,
				offset,
				orderBy: { lastActivityAt: 'desc' },
				populate: ['institution', 'course', 'gameVersion.game'],
			},
		);
	}

	findAdminPage(where: FilterQuery<SupportTicket>, limit: number, offset: number): Promise<[SupportTicket[], number]> {
		return this.repository.findAndCount(where, {
			limit,
			offset,
			orderBy: { lastActivityAt: 'desc' },
			populate: ['requester', 'institution', 'course', 'gameVersion.game'],
		});
	}

}