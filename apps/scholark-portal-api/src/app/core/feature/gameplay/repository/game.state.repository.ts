import { type EntityData, EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GameState } from '../model/game.state.entity';

@Injectable()
export class GameStateRepository extends MikroOrmEntityRepository<GameState> {

	constructor(
		@InjectRepository(GameState) repository: EntityRepository<GameState>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GameState, repository, transactionContext);
	}

	async replace(data: EntityData<GameState>): Promise<void> {
		await this.repository.upsert(data, {
			onConflictAction: 'merge',
			onConflictFields: ['gameLicense'],
		});
	}

}
