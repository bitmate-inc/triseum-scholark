import { randomUUID } from 'node:crypto';

import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GameProgressSnapshot } from '../model/game.progress.snapshot.entity';

@Injectable()
export class GameProgressSnapshotRepository extends MikroOrmEntityRepository<GameProgressSnapshot> {

	constructor(
		@InjectRepository(GameProgressSnapshot) repository: EntityRepository<GameProgressSnapshot>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GameProgressSnapshot, repository, transactionContext);
	}

	async replace(data: Pick<GameProgressSnapshot, 'content' | 'gameLicense' | 'schemaVersion' | 'updatedAt'>): Promise<GameProgressSnapshot> {
		const em = this.repository.getEntityManager();
		const [row] = await em.getConnection().execute<{ id: string; revision_id: string; revision_number: number }[]>(`
			INSERT INTO game_progress_snapshot AS snapshot
				(game_license_id, schema_version, content, updated_at, revision_id, revision_number)
			VALUES (?, ?, ?::jsonb, ?, ?, 1)
			ON CONFLICT (game_license_id) DO UPDATE SET
				schema_version = excluded.schema_version,
				content = excluded.content,
				updated_at = excluded.updated_at,
				cutoff_snapshot = CASE WHEN snapshot.cutoff_snapshot IS NULL
					AND snapshot.updated_at <= ? AND excluded.updated_at > ?
					THEN jsonb_build_object('content', snapshot.content, 'schemaVersion', snapshot.schema_version,
						'updatedAt', snapshot.updated_at, 'revisionId', coalesce(snapshot.revision_id, snapshot.id),
						'revisionNumber', snapshot.revision_number)
					ELSE snapshot.cutoff_snapshot END,
				power_score_indexed = false,
				revision_id = CASE WHEN (snapshot.schema_version, snapshot.content) = (excluded.schema_version, excluded.content)
					THEN coalesce(snapshot.revision_id, snapshot.id) ELSE excluded.revision_id END,
				revision_number = CASE WHEN (snapshot.schema_version, snapshot.content) = (excluded.schema_version, excluded.content)
					THEN snapshot.revision_number ELSE snapshot.revision_number + 1 END
			RETURNING id, revision_id, revision_number
		`, [data.gameLicense.id, data.schemaVersion, JSON.stringify(data.content), data.updatedAt, randomUUID(), data.gameLicense.sectionGameListing?.endAt ?? null,
			data.gameLicense.sectionGameListing?.endAt ?? null],
		'all', em.getTransactionContext());

		return Object.assign(new GameProgressSnapshot(), data, {
			id: row.id,
			revisionId: row.revision_id,
			revisionNumber: row.revision_number,
		});
	}

	async replacePowerScores(snapshot: GameProgressSnapshot, sectionIndexSet: Set<string>): Promise<void> {
		const listingId = snapshot.gameLicense.sectionGameListing?.id;
		if (!listingId) {
			return;
		}
		const rows = (snapshot.content.sectionList ?? []).flatMap((section) => {
			const score = section.metrics?.powerScore;
			return section.completed === true && sectionIndexSet.has(section.sectionIndex) && typeof score === 'number'
				? [{ section_index: section.sectionIndex, power_score: score }]
				: [];
		});
		const em = this.repository.getEntityManager();
		const connection = em.getConnection();
		const transaction = em.getTransactionContext();
		await connection.execute('delete from game_license_power_score where game_license_id = ?', [snapshot.gameLicense.id], 'run', transaction);
		await connection.execute(`
			insert into game_license_power_score (game_license_id, section_game_listing_id, schema_version, section_index, power_score)
			select ?, ?, ?, entry.section_index, entry.power_score
			from jsonb_to_recordset(?::jsonb) as entry(section_index text, power_score double precision)
		`, [snapshot.gameLicense.id, listingId, snapshot.schemaVersion, JSON.stringify(rows)], 'run', transaction);
		await connection.execute('update game_progress_snapshot set power_score_indexed = true where id = ?', [snapshot.id], 'run', transaction);
	}

}
