import type { EntityRepository } from '@mikro-orm/core';

import type { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import type { GameLicense } from '../model/game.license.entity';
import { GameLicenseRepository } from './game.license.repository';

describe('GameLicenseRepository', () => {
	it('checks for any section license belonging to the user without filtering by date', async () => {
		const findOne = jest.fn().mockResolvedValueOnce({ id: 'license-1' }).mockResolvedValueOnce(null);
		const repository = new GameLicenseRepository(
			{ findOne } as unknown as EntityRepository<GameLicense>,
			{ getEntityManager: () => undefined } as unknown as MikroOrmTransactionContext,
		);

		expect(await repository.hasSectionLicense('user-1')).toBe(true);
		expect(await repository.hasSectionLicense('user-2')).toBe(false);
		expect(findOne).toHaveBeenNthCalledWith(1, { sectionGameListing: { $ne: null }, user: 'user-1' }, { fields: ['id'] });
		expect(findOne).toHaveBeenNthCalledWith(2, { sectionGameListing: { $ne: null }, user: 'user-2' }, { fields: ['id'] });
	});
});