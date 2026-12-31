import type { GameLicense } from '../../game/model/game.license.entity';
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
				eventMappings: [{
					eventType: 'win', eventSchemaVersion: 1, sectionIndex: '1', complete: true, metrics: [{ key: 'points', path: 'score' }],
				}],
			}
		},
	} as unknown as GameLicense;
	const incoming = {
		schemaVersion: 1,
		sectionList: [{ sectionIndex: '1', completed: true, metrics: { points: 999, attempts: 2 } }],
	};
	const repository = { findOneBy: jest.fn(), replace: jest.fn() };
	const eventRepository = { findOneBy: jest.fn(), record: jest.fn() };
	const command = new SaveGameProgressCommand(repository as never,
		{ transactional: (work: () => Promise<void>) => work() } as never, {} as never,
		{ findOneBy: async () => ({ isActive: () => true }) } as never, eventRepository as never);

	beforeEach(() => jest.clearAllMocks());

	it('keeps wins on other levels and only replaces snapshot-owned metrics', async () => {
		const win = { sectionIndex: '0', completed: true, metrics: { powerScore: 50 } };
		repository.findOneBy.mockResolvedValueOnce({
			schemaVersion: 1, content: {
				sectionList: [win, { sectionIndex: '1', completed: true, metrics: { points: 60 } }],
			}
		});
		await command.execute(license, { ...incoming, summary: { completionPercent: 0, completed: false, sessionCount: 2 } });
		expect(repository.replace.mock.calls[0][0].content.summary).toEqual({ completionPercent: 100, completed: true, sessionCount: 2 });
		expect(repository.replace.mock.calls[0][0].content.sectionList).toEqual([
			win, { sectionIndex: '1', completed: true, completionPercent: 100, metrics: { points: 60, attempts: 2 } },
		]);
	});

	it('reserves event-owned fields even on the first snapshot', async () => {
		await command.execute(license, { ...incoming, summary: { completionPercent: 100, completed: true } });
		expect(repository.replace.mock.calls[0][0].content.summary).toEqual({ completionPercent: 0, completed: false });
		const [level] = repository.replace.mock.calls[0][0].content.sectionList;
		expect(level.completed).toBeUndefined();
		expect(level.metrics).toEqual({ attempts: 2 });
	});

	it('updates a stale summary after an event completes a level and keeps the remaining summary fields', async () => {
		repository.findOneBy.mockResolvedValueOnce({
			schemaVersion: 1,
			content: { summary: { completionPercent: 0, completed: false, playTimeSeconds: 30, metrics: { score: 12 } } },
		});
		await command.recordEvent(license, {
			eventId: 'win-1', eventType: 'win', schemaVersion: 1, occurredAt: new Date(), payload: { score: 60 },
		});
		expect(repository.replace.mock.calls[0][0].content.summary).toEqual({
			completionPercent: 50, completed: false, playTimeSeconds: 30, metrics: { score: 12 },
		});
	});

	it('preserves the game summary when events own only metrics', async () => {
		const metricLicense = {
			...license,
			gameVersion: {
				progressStructure: {
					...license.gameVersion.progressStructure!,
					eventMappings: [{ sectionIndex: '1', metrics: [{ key: 'points' }] }],
				},
			},
		} as unknown as GameLicense;
		const summary = { completionPercent: 54, completed: false };
		await command.execute(metricLicense, { ...incoming, summary });
		expect(repository.replace.mock.calls[0][0].content.summary).toEqual(summary);
	});

	it('rejects stale clients without reporting a successful save', async () => {
		repository.findOneBy.mockResolvedValueOnce({ schemaVersion: 2 });
		await expect(command.execute(license, incoming)).rejects.toMatchObject({ code: 'conflict' });
		expect(repository.replace).not.toHaveBeenCalled();
	});
});
