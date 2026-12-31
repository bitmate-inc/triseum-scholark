import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { EulaRevision } from '../model/eula.revision.entity';
import { Game } from '../model/game.entity';
import { GameVersion } from '../model/game.version.entity';

@Injectable()
export class AssignGameAgreementCommand {

	constructor(private readonly em: EntityManager) {}

	async execute(gameId: string, versionId: string, revisionId: string | null) {
		return this.em.transactional(async (em) => {
			const version = await em.findOne(GameVersion, { id: versionId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!version) throw new NotFoundException();
			const game = await em.findOneOrFail(Game, { id: gameId });
			const revision = revisionId ? await em.findOne(EulaRevision,
				{ id: revisionId, publisher: game.publisher.id, publishedAt: { $lte: new Date() } }) : null;
			if (revisionId && !revision) throw new BadRequestException('Select a published agreement from this publisher.');
			version.eulaRevision = revision;
			await em.flush();
			return { revisionId: revision?.id ?? null };
		});
	}

}
