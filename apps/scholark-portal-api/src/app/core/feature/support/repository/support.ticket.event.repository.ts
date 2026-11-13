import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SupportTicketEvent } from '../model/support.ticket.event.entity';

@Injectable()
export class SupportTicketEventRepository extends MikroOrmEntityRepository<SupportTicketEvent> {

	constructor(
		@InjectRepository(SupportTicketEvent) repository: EntityRepository<SupportTicketEvent>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SupportTicketEvent, repository, transactionContext);
	}

	findAllByTicket(ticketId: string): Promise<SupportTicketEvent[]> {
		return this.repository.find(
			{ ticket: ticketId },
			{ orderBy: { createdAt: 'asc' }, populate: ['actor'] },
		);
	}

}