import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SupportMessage, SupportMessageVisibility } from '../model/support.message.entity';

@Injectable()
export class SupportMessageRepository extends MikroOrmEntityRepository<SupportMessage> {

	constructor(
		@InjectRepository(SupportMessage) repository: EntityRepository<SupportMessage>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SupportMessage, repository, transactionContext);
	}

	findPublicByTicket(ticketId: string): Promise<SupportMessage[]> {
		return this.repository.find(
			{ ticket: ticketId, visibility: SupportMessageVisibility.PUBLIC },
			{ orderBy: { createdAt: 'asc' }, populate: ['author'] },
		);
	}

	findAllByTicket(ticketId: string): Promise<SupportMessage[]> {
		return this.repository.find(
			{ ticket: ticketId },
			{ orderBy: { createdAt: 'asc' }, populate: ['author'] },
		);
	}

}