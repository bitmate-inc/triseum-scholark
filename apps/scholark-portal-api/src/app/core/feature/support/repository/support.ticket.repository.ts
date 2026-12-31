import {
	EntityRepository,
	FilterQuery,
	LockMode,
	raw
} from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SupportTicket } from '../model/support.ticket.entity';

export const ticketSorts = ['activity-asc', 'activity-desc', 'urgency-asc', 'urgency-desc', 'status-asc', 'status-desc'] as const;
export type TicketSort = typeof ticketSorts[number];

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
				orderBy: { lastActivityAt: 'desc', id: 'asc' },
				populate: ['institution', 'course', 'gameVersion.game'],
			},
		);
	}

	findAdminPage(where: FilterQuery<SupportTicket>, limit: number, offset: number, sort?: TicketSort): Promise<[SupportTicket[], number]> {
		const direction: 'asc' | 'desc' = sort?.endsWith('-asc') ? 'asc' : 'desc';
		const priority = sort?.startsWith('urgency-')
			? { [raw((alias) => `case ${alias}.urgency when 'high' then 2 when 'normal' then 1 else 0 end`)]: direction }
			: sort?.startsWith('status-') ? { status: direction } : {};
		return this.repository.findAndCount(where, {
			limit,
			offset,
			orderBy: [priority, { lastActivityAt: sort === 'activity-asc' ? 'asc' : 'desc', id: 'asc' }],
			populate: ['requester', 'institution', 'course', 'gameVersion.game'],
		});
	}

}