import { EntityRepository, LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { InstructorInvitation } from '../model/instructor.invitation.entity';

@Injectable()
export class InstructorInvitationRepository extends MikroOrmEntityRepository<InstructorInvitation> {

	constructor(
		@InjectRepository(InstructorInvitation) repository: EntityRepository<InstructorInvitation>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(InstructorInvitation, repository, transactionContext);
	}

	async findByTokenForUpdate(tokenHash: string): Promise<InstructorInvitation | undefined> {
		return (await this.repository.findOne({ tokenHash }, {
			lockMode: LockMode.PESSIMISTIC_WRITE,
			populate: ['instructor'],
			refresh: true,
		})) ?? undefined;
	}

}
