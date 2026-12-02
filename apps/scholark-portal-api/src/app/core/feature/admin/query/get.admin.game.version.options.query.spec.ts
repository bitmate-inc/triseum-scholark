import type { EntityManager } from '@mikro-orm/postgresql';

import { GameCustomization } from '../../game/model/game.customization.entity';
import { GameVersion } from '../../game/model/game.version.entity';
import { GetAdminGameVersionOptionsQuery } from './get.admin.game.version.options.query';

describe(GetAdminGameVersionOptionsQuery.name, () => {
	it('loads one page of version options and groups their customizations without loading content blobs', async () => {
		const customization = { id: 'customization', gameVersion: { id: 'version-b' }, createdAt: new Date() };
		const findAndCount = jest.fn().mockResolvedValue([[
			{ id: 'version-a', game: { id: 'game-a', title: 'Game A' }, publisherVersion: '1' },
			{ id: 'version-b', game: { id: 'game-b', title: 'Game B' }, publisherVersion: '2', supportedUntil: '2027-01-01' },
		], 120]);
		const find = jest.fn().mockResolvedValue([customization]);
		const query = new GetAdminGameVersionOptionsQuery({ find, findAndCount } as unknown as EntityManager);

		const result = await query.execute({ limit: 200, offset: 100 });

		expect(findAndCount).toHaveBeenCalledWith(GameVersion, {}, expect.objectContaining({
			limit: 100,
			offset: 100,
			fields: ['id', 'game.id', 'game.title', 'publisherVersion', 'supportedUntil'],
		}));
		expect(find).toHaveBeenCalledWith(GameCustomization, { gameVersion: { $in: ['version-a', 'version-b'] } }, expect.objectContaining({
			fields: ['id', 'gameVersion.id', 'createdAt', 'publishedAt'],
		}));
		expect(result).toMatchObject({
			totalItemCount: 120,
			optionList: [
				{ id: 'version-a', gameTitle: 'Game A', customizationList: [] },
				{ id: 'version-b', gameTitle: 'Game B', supportedUntil: '2027-01-01', customizationList: [customization] },
			],
		});
	});

	it('skips the customization query when there are no versions on the page', async () => {
		const findAndCount = jest.fn().mockResolvedValue([[], 0]);
		const find = jest.fn();
		const query = new GetAdminGameVersionOptionsQuery({ find, findAndCount } as unknown as EntityManager);

		await expect(query.execute()).resolves.toEqual({ optionList: [], totalItemCount: 0 });
		expect(find).not.toHaveBeenCalled();
	});
});
