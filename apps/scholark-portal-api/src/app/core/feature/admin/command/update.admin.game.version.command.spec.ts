import { ConflictException } from '@nestjs/common';

import { GameVersion } from '../../game/model/game.version.entity';
import type { GameVersionRepository } from '../../game/repository/game.version.repository';
import { UpdateAdminGameVersionCommand } from './update.admin.game.version.command';

function createContext() {
	const version = Object.assign(new GameVersion(), {
		publishedAt: new Date('2020-01-01T00:00:00Z'),
		runUrl: 'https://example.test/runtime',
	});
	const repository = {
		findOneBy: jest.fn().mockResolvedValue(version),
		save: jest.fn().mockResolvedValue(version),
	};
	const command = new UpdateAdminGameVersionCommand(repository as unknown as GameVersionRepository);
	return { command, repository, version };
}

describe(UpdateAdminGameVersionCommand.name, () => {
	it('sets and clears the support end date on a published version', async () => {
		const { command, repository, version } = createContext();

		await command.execute('game', 'version', { supportedUntil: '2026-12-01' });
		expect(version.supportedUntil).toBe('2026-12-01');

		await command.execute('game', 'version', { supportedUntil: null });
		expect(version.supportedUntil).toBeNull();
		expect(repository.save).toHaveBeenCalledTimes(2);
	});

	it('rejects runtime changes included in a published version support update', async () => {
		const { command, repository, version } = createContext();

		await expect(command.execute('game', 'version', {
			runUrl: 'https://example.test/new-runtime',
			supportedUntil: '2026-12-01',
		})).rejects.toThrow(ConflictException);

		expect(version.supportedUntil).toBeUndefined();
		expect(repository.save).not.toHaveBeenCalled();
	});
});
