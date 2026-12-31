import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import { EulaAcceptance } from '../model/eula.acceptance.entity';
import { GameLicense } from '../model/game.license.entity';
import { GameVersion, isGameVersionSupported } from '../model/game.version.entity';

@Injectable()
export class AcceptGameAgreementCommand {

	constructor(private readonly unitOfWork: MikroOrmUnitOfWork) {}

	async execute(userId: string, licenseId: string, revisionId: string): Promise<void> {
		await this.unitOfWork.transactional(async (em) => {
			const license = await em.findOne(GameLicense, { id: licenseId, user: userId });
			if (!license?.isActive()) throw new ApplicationError('not_found', 'Not Found');
			const version = await em.findOneOrFail(GameVersion, { id: license.gameVersion.id },
				{ lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });
			if (!version.runUrl || !isGameVersionSupported(version)) throw new ApplicationError('not_found', 'Not Found');
			if (version.eulaRevision?.id !== revisionId) throw new ApplicationError('conflict', 'The assigned agreement changed. Reload and try again.');
			await em.upsert(EulaAcceptance, { user: userId, revision: revisionId, acceptedAt: new Date() },
				{ onConflictFields: ['user', 'revision'], onConflictAction: 'ignore' });
		});
	}

}
