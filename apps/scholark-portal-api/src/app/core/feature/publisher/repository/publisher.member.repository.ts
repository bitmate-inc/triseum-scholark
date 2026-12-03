import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { PublisherMember } from '../model/publisher.member.entity';

@Injectable()
export class PublisherMemberRepository extends MikroOrmEntityRepository<PublisherMember> {

	constructor(
		@InjectRepository(PublisherMember) repository: EntityRepository<PublisherMember>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(PublisherMember, repository, transactionContext);
	}

}
