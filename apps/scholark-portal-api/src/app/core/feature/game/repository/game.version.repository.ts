import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GameVersion } from '../model/game.version.entity';

@Injectable()
export class GameVersionRepository extends MikroOrmEntityRepository<GameVersion> {

	constructor(
		@InjectRepository(GameVersion) repository: EntityRepository<GameVersion>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GameVersion, repository, transactionContext);
	}

	async findRuntimeRevision(gameVersionId: string, revision: number) {
		const em = this.repository.getEntityManager();
		const [row] = await em.getConnection().execute<{ runtime: NonNullable<GameVersion['runtimeHistory']>[number] }[]>(`
			SELECT runtime FROM game_version AS version
			CROSS JOIN LATERAL jsonb_array_elements(version.runtime_history) AS runtime
			WHERE version.id = ? AND (runtime->>'revision')::int = ? LIMIT 1
		`, [gameVersionId, revision], 'all', em.getTransactionContext());
		return row?.runtime;
	}

}
