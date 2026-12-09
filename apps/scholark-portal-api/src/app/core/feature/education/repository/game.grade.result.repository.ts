import { type EntityData,EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GameGradeResult } from '../model/game.grade.result.entity';

@Injectable()
export class GameGradeResultRepository extends MikroOrmEntityRepository<GameGradeResult> {

	constructor(
		@InjectRepository(GameGradeResult) repository: EntityRepository<GameGradeResult>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GameGradeResult, repository, transactionContext);
	}

	async recordBatch(data: EntityData<GameGradeResult>[]): Promise<void> {
		if (data.length === 0) {
			return;
		}

		await this.repository.upsertMany(data, {
			onConflictAction: 'merge',
			onConflictFields: ['gameLicense', 'gradingRule'],
		});
	}

	async removeGrades(licenses: GameGradeResult['gameLicense'][], rule: GameGradeResult['gradingRule']): Promise<void> {
		if (licenses.length) {
			await this.repository.nativeDelete({ gameLicense: { $in: licenses }, gradingRule: rule });
		}
	}

	async findEligibleForFreeze(
		licenses: GameGradeResult['gameLicense'][], rule: GameGradeResult['gradingRule'], cutoff: Date,
	): Promise<Map<string | undefined, GameGradeResult>> {
		const rows = await this.repository.find(
			{ gameLicense: { $in: licenses }, gradingRule: rule, sourceProgressUpdatedAt: { $lte: cutoff } },
			{ orderBy: { sourceProgressRevisionNumber: 'ASC', sourceProgressUpdatedAt: 'ASC', createdAt: 'ASC' } },
		);
		return new Map(rows.map((row) => [row.gameLicense.id, row]));
	}

}
