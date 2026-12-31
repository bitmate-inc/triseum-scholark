import { PayloadTooLargeException } from '@nestjs/common';

import type { GameProgressStructure } from '../../core/feature/game/model/game.progress.structure';
import { SaveGameProgressCommand } from '../../core/feature/gameplay/command/save.game.progress.command';
import { SaveGameStateCommand } from '../../core/feature/gameplay/command/save.game.state.command';
import { GameInteractionService } from './game-interaction.service';
import { GameLaunchSessionService } from './game-launch-session.service';

const testProgressStructure: GameProgressStructure = {
	schemaVersion: 1,
	sectionList: [{
		sectionIndex: '0',
		label: 'Act 1',
		metricList: [
			{ key: 'points', label: 'Points', pointsPossible: 120 },
			{ key: 'newPoints', label: 'New points' },
		],
	}],
};

describe(GameInteractionService.name, () => {
	it('records events idempotently against the exact licensed Game Version', async () => {
		const gameVersion = { id: 'version-id' };
		const license = {
			gameVersion,
			id: 'license-id',
		};
		const eventRepository = { record: jest.fn() };
		const stateRepository = { replace: jest.fn() };
		const sessionService = { authorizeGameSession: jest.fn().mockResolvedValue(license) };
		const progressRepository = { findOneBy: jest.fn(), replace: jest.fn(async (data: unknown) => data) };
		const service = new GameInteractionService(
			stateRepository as never,
			sessionService as unknown as GameLaunchSessionService,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<void>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);
		const event = {
			eventId: 'event-1',
			eventType: 'level.completed',
			occurredAt: '2026-01-02T03:04:05.000Z',
			payload: { level: 1 },
			schemaVersion: 1,
		};

		await expect(service.recordEvent('session=token', event)).resolves.toEqual({ accepted: true, eventId: 'event-1' });
		expect(eventRepository.record).toHaveBeenCalledWith(
			expect.objectContaining({
				eventId: 'event-1',
				gameLicense: license,
				gameVersion,
			}),
		);
	});

	it('rejects oversized state before attempting to persist it', async () => {
		const license = {
			gameVersion: { id: 'version-id', progressStructure: testProgressStructure },
			id: 'license-id',
		};
		const eventRepository = { record: jest.fn() };
		const stateRepository = { replace: jest.fn() };
		const sessionService = { authorizeGameSession: jest.fn().mockResolvedValue(license) };
		const progressRepository = { findOneBy: jest.fn(), replace: jest.fn(async (data: unknown) => data) };
		const service = new GameInteractionService(
			stateRepository as never,
			sessionService as unknown as GameLaunchSessionService,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<void>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);

		await expect(service.saveState('session=token', {
			schemaVersion: 1,
			state: { value: 'x'.repeat(1024 * 1024) },
		})).rejects.toBeInstanceOf(PayloadTooLargeException);
		expect(stateRepository.replace).not.toHaveBeenCalled();
	});

	it('replaces the progress snapshot for the authorized license', async () => {
		const license = {
			gameVersion: { id: 'version-id', progressStructure: testProgressStructure },
			id: 'license-id',
		};
		const eventRepository = { record: jest.fn() };
		const stateRepository = { replace: jest.fn() };
		const sessionService = { authorizeGameSession: jest.fn().mockResolvedValue(license) };
		const progressRepository = { findOneBy: jest.fn(), replace: jest.fn(async (data: unknown) => data) };
		const service = new GameInteractionService(
			stateRepository as never,
			sessionService as unknown as GameLaunchSessionService,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<void>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);
		const progressData = {
			schemaVersion: 1,
			summary: { completionPercent: 54, metrics: { totalPoints: 108 } },
			sectionList: [{ sectionIndex: '0', metrics: { points: 120, newPoints: 40.5 } }],
		};

		const result = await service.saveProgress('session=token', progressData);

		expect(result).toMatchObject({ schemaVersion: 1, updatedAt: expect.any(Date) });
		expect(progressRepository.replace).toHaveBeenCalledWith(
			expect.objectContaining({
				content: {
					sectionList: progressData.sectionList,
					summary: progressData.summary,
				},
				gameLicense: license,
				schemaVersion: 1,
				updatedAt: expect.any(Date),
			}),
		);
	});

	it('keeps wins and the best eligible power score when a different save reports progress', async () => {
		const eventRepository = { record: jest.fn() };
		const level = { sectionIndex: '0', completed: true, metrics: { powerScore: 600 } };
		const otherLevel = { sectionIndex: '1', completed: true, metrics: { powerScore: -10 } };
		const license = {
			gameVersion: {
				progressStructure: {
					schemaVersion: 2,
					sectionList: ['0', '1'].map((sectionIndex) => ({
						sectionIndex, label: sectionIndex, metricList: [{ key: 'powerScore', label: 'Power score' }],
					})),
				},
			},
			id: 'license-id',
		};
		const progressRepository = {
			findOneBy: jest.fn().mockResolvedValue({ schemaVersion: 2, content: { sectionList: [level] } }),
			replace: jest.fn(async (data: unknown) => data),
		};
		const service = new GameInteractionService(
			{} as never,
			{ authorizeGameSession: jest.fn().mockResolvedValue(license) } as never,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<unknown>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);

		await service.saveProgress(undefined, {
			schemaVersion: 2,
			sectionList: [{ ...level, metrics: { powerScore: 350 } }, otherLevel],
		});
		expect(progressRepository.replace).toHaveBeenLastCalledWith(expect.objectContaining({
			content: { sectionList: [level, otherLevel] },
		}));
		await expect(service.saveProgress(undefined, {
			schemaVersion: 2,
			sectionList: [{ ...level, completed: false }],
		})).rejects.toThrow('Power score requires a won level.');
	});

	it('maps only matching events to progress, preserves mapped scores, and ignores retries', async () => {
		const license = {
			id: 'license-id',
			gameVersion: {
				progressStructure: {
					schemaVersion: 3,
					sectionList: [{ sectionIndex: '0', label: 'Level 1', metricList: [{ key: 'points', pointsPossible: 100 }] }],
					eventMappings: [{
						eventType: 'level.complete', eventSchemaVersion: 1, sectionIndex: '0', sectionPath: 'sectionIndex',
						matchPath: 'outcome', matchValue: 'win', complete: true,
						metrics: [{ key: 'points', path: 'metrics.score', aggregate: 'maximum' }],
					}],
				},
			},
		};
		let storedProgress: unknown;
		const progressRepository = {
			findOneBy: jest.fn(async () => storedProgress),
			replace: jest.fn(async (data: unknown) => { storedProgress = data; }),
		};
		const recorded = new Set<string>();
		const eventRepository = {
			findOneBy: jest.fn(async ({ eventId }: { eventId: string }) => recorded.has(eventId) ? { eventId } : undefined),
			record: jest.fn(async ({ eventId }: { eventId: string }) => { recorded.add(eventId); }),
		};
		const service = new GameInteractionService(
			{} as never,
			{ authorizeGameSession: jest.fn().mockResolvedValue(license) } as never,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<unknown>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);
		const submit = (eventId: string, sectionIndex: string, score: number) => service.recordEvent(undefined, {
			eventId, eventType: 'level.complete', schemaVersion: 1, occurredAt: '2026-01-02T03:04:05.000Z',
			payload: { sectionIndex, outcome: 'win', metrics: { score } },
		});

		await submit('unmapped', '1', 99);
		await submit('mapped', '0', 80);
		await submit('mapped', '0', 95);
		await submit('lower-score', '0', 60);
		expect(progressRepository.replace).toHaveBeenCalledTimes(1);
		expect(eventRepository.record).toHaveBeenCalledTimes(3);

		await service.saveProgress(undefined, { schemaVersion: 3, sectionList: [] });
		expect(progressRepository.replace).toHaveBeenLastCalledWith(expect.objectContaining({
			schemaVersion: 3,
			content: {
				summary: { completed: true, completionPercent: 100 },
				sectionList: [{ sectionIndex: '0', completed: true, completionPercent: 100, metrics: { points: 80 } }],
			},
		}));
	});

	it('rejects stale save writes under the license lock', async () => {
		const savedAt = new Date('2026-01-02T03:04:05.000Z');
		const stateRepository = { findOneBy: jest.fn().mockResolvedValue({ savedAt }), replace: jest.fn() };
		const license = { id: 'license-id', gameVersion: { id: 'version-id' } };
		const service = new GameInteractionService(
			stateRepository as never,
			{ authorizeGameSession: jest.fn().mockResolvedValue(license) } as never,
			{} as never,
			new SaveGameStateCommand(
				{ transactional: async (work: () => Promise<unknown>) => work() } as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				stateRepository as never,
			),
		);

		await expect(service.saveState(undefined, { schemaVersion: 1, state: {}, expectedSavedAt: null }))
			.rejects.toMatchObject({ code: 'conflict' });
		expect(stateRepository.replace).not.toHaveBeenCalled();
		const result = await service.saveState(undefined, { schemaVersion: 1, state: {}, expectedSavedAt: savedAt.toISOString() });
		expect(result.savedAt.getTime()).toBeGreaterThan(savedAt.getTime());
	});

	it('rejects invalid section references and non-numeric metrics before persistence', async () => {
		const license = { gameVersion: { id: 'version-id', progressStructure: testProgressStructure }, id: 'license-id' };
		const eventRepository = { record: jest.fn() };
		const stateRepository = { replace: jest.fn() };
		const sessionService = { authorizeGameSession: jest.fn().mockResolvedValue(license) };
		const progressRepository = { findOneBy: jest.fn(), replace: jest.fn(async (data: unknown) => data) };
		const service = new GameInteractionService(
			stateRepository as never,
			sessionService as unknown as GameLaunchSessionService,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<void>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);

		await expect(service.saveProgress('session=token', {
			schemaVersion: 1,
			sectionList: [{ sectionIndex: '9' }],
		})).rejects.toThrow('Unknown GameVersion section index: 9.');
		await expect(service.saveProgress('session=token', {
			schemaVersion: 1,
			summary: { metrics: { totalPoints: '108' as unknown as number } },
		})).rejects.toThrow('Game progress metrics must have valid names and finite numeric values');
		for (const points of [-1, 121, Number.MAX_VALUE]) {
			await expect(service.saveProgress('session=token', {
				schemaVersion: 1,
				sectionList: [{ sectionIndex: '0', metrics: { points } }],
			})).rejects.toThrow('Metric points must be between zero and 120.');
		}
		expect(progressRepository.replace).not.toHaveBeenCalled();
	});

	it('rejects oversized progress before attempting to persist it', async () => {
		const license = { gameVersion: { id: 'version-id' }, id: 'license-id' };
		const eventRepository = { record: jest.fn() };
		const stateRepository = { replace: jest.fn() };
		const sessionService = { authorizeGameSession: jest.fn().mockResolvedValue(license) };
		const progressRepository = { findOneBy: jest.fn(), replace: jest.fn(async (data: unknown) => data) };
		const service = new GameInteractionService(
			stateRepository as never,
			sessionService as unknown as GameLaunchSessionService,
			new SaveGameProgressCommand(
				progressRepository as never,
				{ transactional: async (work: () => Promise<void>) => work() } as never,
				{} as never,
				{ findOneBy: jest.fn().mockResolvedValue({ isActive: () => true }) } as never,
				eventRepository as never,
			),
			{} as never,
		);
		const metrics = Object.fromEntries(
			Array.from({ length: 300 }, (_, index) => [`${'metric'.repeat(170)}-${index}`, index]),
		);

		await expect(service.saveProgress('session=token', {
			schemaVersion: 1,
			summary: { metrics },
		})).rejects.toBeInstanceOf(PayloadTooLargeException);
		expect(progressRepository.replace).not.toHaveBeenCalled();
	});
});