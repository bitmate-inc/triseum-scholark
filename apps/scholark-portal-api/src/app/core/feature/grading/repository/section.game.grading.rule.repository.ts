import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { User } from '../../user/model/user.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';

@Injectable()
export class SectionGameGradingRuleRepository extends MikroOrmEntityRepository<SectionGameGradingRule> {

	constructor(
		@InjectRepository(SectionGameGradingRule) repository: EntityRepository<SectionGameGradingRule>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SectionGameGradingRule, repository, transactionContext);
	}

	getEditor(userId: string): User {
		return this.repository.getEntityManager().getReference(User, userId);
	}

	async findForListing(sectionGameListing: string): Promise<SectionGameGradingRule | undefined> {
		const rule = await this.repository.findOne({ sectionGameListing });
		if (rule && !rule.progressStructure) {
			await this.repository.getEntityManager().populate(rule, ['sectionGameListing.gameVersion.runtimeHistory']);
		}
		return rule ?? undefined;
	}

}
