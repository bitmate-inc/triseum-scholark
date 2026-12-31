import type { GameLicense } from '../../game/model/game.license.entity';
import { SaveGameStateCommand } from './save.game.state.command';

describe(SaveGameStateCommand.name, () => {
	const license = { id: 'one', gameVersion: {} } as GameLicense;
	const savedAt = new Date('2026-03-01T10:00:00Z');
	const repository = { findOneBy: async () => ({ schemaVersion: 2, savedAt }), replace: jest.fn() };
	const command = new SaveGameStateCommand(
		{ transactional: (work: () => Promise<void>) => work() } as never,
		{ findOneBy: async () => ({ isActive: () => true }) } as never,
		repository as never,
	);

	beforeEach(() => jest.clearAllMocks());

	it.each([undefined, savedAt.toISOString()])('rejects a schema downgrade with expectedSavedAt %s', async (expectedSavedAt) => {
		await expect(command.execute(license, { schemaVersion: 1, state: {}, expectedSavedAt })).rejects.toMatchObject({ code: 'conflict' });
		expect(repository.replace).not.toHaveBeenCalled();
	});

	it.each([2, 3])('allows a current or newer schema (%i) with a matching timestamp', async (schemaVersion) => {
		await command.execute(license, { schemaVersion, state: {}, expectedSavedAt: savedAt.toISOString() });
		expect(repository.replace).toHaveBeenCalledWith(expect.objectContaining({ schemaVersion }));
	});
});
