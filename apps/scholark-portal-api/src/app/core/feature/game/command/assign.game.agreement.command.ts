import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import { EulaRevision } from '../model/eula.revision.entity';
import { Game } from '../model/game.entity';
import { GameVersion } from '../model/game.version.entity';

@Injectable()
export class AssignGameAgreementCommand {

	constructor(private readonly unitOfWork: MikroOrmUnitOfWork) {}

	async execute(gameId: string, versionId: string, revisionId: string | null) {
		return this.unitOfWork.transactional(async (em) => {
			const version = await em.findOne(GameVersion, { id: versionId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!version) throw new ApplicationError('not_found', 'Not Found');
			const game = await em.findOneOrFail(Game, { id: gameId });
			const revision = revisionId ? await em.findOne(EulaRevision,
				{ id: revisionId, publisher: game.publisher.id, publishedAt: { $lte: new Date() } }) : null;
			if (revisionId && !revision) throw new ApplicationError('invalid_input', 'Select a published agreement from this publisher.');
			version.eulaRevision = revision;
			await em.flush();
			return { revisionId: revision?.id ?? null };
		});
	}

}
