import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { InstructorUser } from '../model/instructor.user.entity';

@Injectable()
export class InstructorUserRepository extends MikroOrmEntityRepository<InstructorUser> {

	constructor(
		@InjectRepository(InstructorUser)
		repository: EntityRepository<InstructorUser>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(InstructorUser, repository, transactionContext);
	}

	async findByUserId(userId: string) {
		return this.repository.findOne(
			{ user: { id: userId } },
			{ populate: ['instructor'] },
		);
	}

	async findByInstructorId(instructorId: string) {
		return this.repository.findOne(
			{ instructor: { id: instructorId } },
			{ populate: ['user'] },
		);
	}

	async findByInstructorIdList(instructorIdList: string[]): Promise<InstructorUser[]> {
		if (instructorIdList.length === 0) {
			return [];
		}

		return this.repository.find({
			instructor: { id: { $in: instructorIdList } },
		});
	}

	async existsByUserId(userId: string): Promise<boolean> {
		const instructorUser = await this.repository.findOne(
			{ user: { id: userId } },
			{ fields: ['id'] },
		);

		return !!instructorUser;
	}

}
