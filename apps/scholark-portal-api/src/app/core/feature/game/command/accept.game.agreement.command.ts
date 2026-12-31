import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { EulaAcceptance } from '../model/eula.acceptance.entity';
import { GameLicense } from '../model/game.license.entity';
import { GameVersion, isGameVersionSupported } from '../model/game.version.entity';

@Injectable()
export class AcceptGameAgreementCommand {

	constructor(private readonly em: EntityManager) {}

	async execute(userId: string, licenseId: string, revisionId: string): Promise<void> {
		await this.em.transactional(async (em) => {
			const license = await em.findOne(GameLicense, { id: licenseId, user: userId });
			if (!license?.isActive()) throw new NotFoundException();
			const version = await em.findOneOrFail(GameVersion, { id: license.gameVersion.id },
				{ lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });
			if (!version.runUrl || !isGameVersionSupported(version)) throw new NotFoundException();
			if (version.eulaRevision?.id !== revisionId) throw new ConflictException('The assigned agreement changed. Reload and try again.');
			await em.upsert(EulaAcceptance, { user: userId, revision: revisionId, acceptedAt: new Date() },
				{ onConflictFields: ['user', 'revision'], onConflictAction: 'ignore' });
		});
	}

}
