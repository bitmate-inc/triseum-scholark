import { type EntityData, EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GamePlayEvent } from '../model/game.play.event.entity';

@Injectable()
export class GamePlayEventRepository extends MikroOrmEntityRepository<GamePlayEvent> {

	constructor(
		@InjectRepository(GamePlayEvent) repository: EntityRepository<GamePlayEvent>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GamePlayEvent, repository, transactionContext);
	}

	async record(data: EntityData<GamePlayEvent>): Promise<void> {
		await this.repository.upsert(data, {
			onConflictAction: 'ignore',
			onConflictFields: ['gameLicense', 'eventId'],
		});
	}

}
