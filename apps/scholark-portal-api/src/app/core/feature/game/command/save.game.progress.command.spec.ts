import { ConflictException } from '@nestjs/common';

import type { GameLicense } from '../model/game.license.entity';
import { SaveGameProgressCommand } from './save.game.progress.command';

describe(SaveGameProgressCommand.name, () => {
	const license = {
		id: 'one',
		gameVersion: {
			progressStructure: {
				schemaVersion: 1,
				sectionList: [
					{ sectionIndex: '0', metricList: [{ key: 'powerScore' }] },
					{ sectionIndex: '1', metricList: [{ key: 'points' }, { key: 'attempts' }] },
				],
				eventMappings: [{ sectionIndex: '1', complete: true, metrics: [{ key: 'points' }] }],
			} 
		},
	} as unknown as GameLicense;
	const incoming = {
		schemaVersion: 1,
		sectionList: [{ sectionIndex: '1', completed: true, metrics: { points: 999, attempts: 2 } }],
	};
	const repository = { findOneBy: jest.fn(), replace: jest.fn() };
	const command = new SaveGameProgressCommand(repository as never,
		{ transactional: (work: () => Promise<void>) => work() } as never, {} as never,
		{ findOneBy: async () => ({ isActive: () => true }) } as never, {} as never);

	beforeEach(() => jest.clearAllMocks());

	it('keeps wins on other levels and only replaces snapshot-owned metrics', async () => {
		const win = { sectionIndex: '0', completed: true, metrics: { powerScore: 50 } };
		repository.findOneBy.mockResolvedValueOnce({
			schemaVersion: 1, content: {
				sectionList: [win, { sectionIndex: '1', completed: true, metrics: { points: 60 } }],
			} 
		});
		await command.execute(license, incoming);
		expect(repository.replace.mock.calls[0][0].content.sectionList).toEqual([
			win, { sectionIndex: '1', completed: true, completionPercent: 100, metrics: { points: 60, attempts: 2 } },
		]);
	});

	it('reserves event-owned fields even on the first snapshot', async () => {
		await command.execute(license, incoming);
		const [level] = repository.replace.mock.calls[0][0].content.sectionList;
		expect(level.completed).toBeUndefined();
		expect(level.metrics).toEqual({ attempts: 2 });
	});

	it('rejects stale clients without reporting a successful save', async () => {
		repository.findOneBy.mockResolvedValueOnce({ schemaVersion: 2 });
		await expect(command.execute(license, incoming)).rejects.toThrow(ConflictException);
		expect(repository.replace).not.toHaveBeenCalled();
	});
});
