import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import type { GameLicense } from '../../game/model/game.license.entity';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { GameStateRepository } from '../repository/game.state.repository';

@Injectable()
export class SaveGameStateCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly licenseRepository: GameLicenseRepository,
		private readonly stateRepository: GameStateRepository,
	) {}

	execute(license: GameLicense, stateData: { state: Record<string, unknown>; expectedSavedAt?: string | null; schemaVersion: number }) {
		return this.unitOfWork.transactional(async () => {
			const lockedLicense = await this.licenseRepository.findOneBy({ id: license.id }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!lockedLicense?.isActive()) {
				throw new ApplicationError('license_unavailable', 'Game license is unavailable');
			}
			const previous = await this.stateRepository.findOneBy({ gameLicense: license.id });
			if (previous && previous.schemaVersion > stateData.schemaVersion) {
				throw new ApplicationError('conflict', 'A newer state schema is already saved for this license.');
			}
			const previousSavedAt = previous?.savedAt;
			const expectedSavedAt = stateData.expectedSavedAt;
			const expectedTime = typeof expectedSavedAt === 'string' ? Date.parse(expectedSavedAt) : expectedSavedAt;
			if (expectedTime !== undefined && expectedTime !== (previousSavedAt?.getTime() ?? null)) {
				throw new ApplicationError('conflict', 'Save data has changed. Reload the current state before retrying.');
			}
			const savedAt = new Date(Math.max(Date.now(), (previousSavedAt?.getTime() ?? 0) + 1));
			await this.stateRepository.replace({
				content: stateData.state,
				gameLicense: license,
				gameVersion: license.gameVersion,
				savedAt,
				schemaVersion: stateData.schemaVersion,
			});

			return { savedAt, schemaVersion: stateData.schemaVersion };
		});
	}

}
