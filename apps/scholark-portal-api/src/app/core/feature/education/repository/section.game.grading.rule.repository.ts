import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';

@Injectable()
export class SectionGameGradingRuleRepository extends MikroOrmEntityRepository<SectionGameGradingRule> {

	constructor(
		@InjectRepository(SectionGameGradingRule) repository: EntityRepository<SectionGameGradingRule>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SectionGameGradingRule, repository, transactionContext);
	}

	async findLatest(sectionGameListing: string, cutoff?: Date): Promise<SectionGameGradingRule | undefined> {
		return (await this.repository.findOne(
			{ sectionGameListing, ...(cutoff && { createdAt: { $lte: cutoff } }) },
			{ orderBy: { revision: 'DESC' } },
		)) ?? undefined;
	}

}
