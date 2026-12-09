import { raw } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';

import type { GameLicense } from '../model/game.license.entity';
import { GameProgressSnapshot } from '../model/game.progress.snapshot.entity';

export async function getProgressSnapshotSummaries(entityManager: EntityManager, licenseList: GameLicense[]): Promise<GameProgressSnapshot[]> {
	return await entityManager.createQueryBuilder(GameProgressSnapshot, 'snapshot')
		.select(['id', 'gameLicense', 'revisionId', 'schemaVersion', 'updatedAt', raw(`
			jsonb_build_object('summary', jsonb_build_object(
				'completionPercent', snapshot.content #> '{summary,completionPercent}',
				'completed', snapshot.content #> '{summary,completed}'
			)) AS content
		`)])
		.where({ gameLicense: { $in: licenseList } }).getResultList() as GameProgressSnapshot[];
}
