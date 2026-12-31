import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable, NotFoundException } from '@nestjs/common';

import { EulaAcceptance } from '../model/eula.acceptance.entity';
import { EulaRevision } from '../model/eula.revision.entity';
import { GameVersion } from '../model/game.version.entity';

export const eulaDocument = (revision: EulaRevision) => ({
	id: revision.id, title: revision.title, version: revision.version, documentUrl: revision.documentUrl,
});

@Injectable()
export class GetGameAgreementQuery {

	constructor(private readonly em: EntityManager) {}

	async requiredAgreement(userId: string, versionId: string) {
		const version = await this.em.findOne(GameVersion, { id: versionId }, { populate: ['eulaRevision'], refresh: true });
		const revision = version?.eulaRevision;
		if (!revision || await this.em.findOne(EulaAcceptance, { user: userId, revision: revision.id })) return undefined;
		return eulaDocument(revision);
	}

	async adminAgreements(publisherId: string) {
		return (await this.em.find(EulaRevision, { publisher: publisherId }, { orderBy: { version: 'ASC' } }))
			.map((revision) => ({ ...eulaDocument(revision), publishedAt: revision.publishedAt }));
	}

	async versionAgreement(gameId: string, versionId: string) {
		const version = await this.em.findOne(GameVersion, { id: versionId, game: gameId });
		if (!version) throw new NotFoundException();
		return { revisionId: version.eulaRevision?.id ?? null };
	}

}
