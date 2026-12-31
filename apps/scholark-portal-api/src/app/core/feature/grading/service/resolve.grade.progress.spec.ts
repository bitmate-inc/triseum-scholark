import { GameVersion } from '../../game/model/game.version.entity';
import type { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { resolveGradeProgress, resolveGradingStructure } from './resolve.grade.progress';

describe('Historical grading', () => {
	const cutoff = new Date('2026-04-15');
	const original = { schemaVersion: 1, sectionList: [] };
	const current = { schemaVersion: 2, sectionList: [] };
	const version = Object.assign(new GameVersion(), {
		progressStructure: current,
		runtimeHistory: [{ effectiveUntil: '2026-04-14', progressStructure: original }],
	});

	it('uses the pinned structure across a runtime edit and resolves existing rules by date', () => {
		const rule = { config: { progressSchemaVersion: 1 }, createdAt: new Date('2026-04-01') } as SectionGameGradingRule;
		expect(resolveGradingStructure(rule, version)).toBe(original);
		rule.progressStructure = original;
		expect(resolveGradingStructure(rule, Object.assign(new GameVersion(), { progressStructure: current }))).toBe(original);
	});

	it('selects the latest eligible source without interpreting newer levels with old definitions', () => {
		const historical = { updatedAt: '2026-04-12', content: { summary: { completionPercent: 70 } } };
		const snapshot = {
			schemaVersion: 2, updatedAt: new Date('2026-04-16'), schemaHistory: { 1: historical },
			cutoffSnapshot: { schemaVersion: 1, updatedAt: '2026-04-13', content: { summary: { completionPercent: 80 } } },
		} as unknown as GameProgressSnapshot;
		expect(resolveGradeProgress(snapshot, 1, cutoff)?.content.summary?.completionPercent).toBe(80);
		expect(resolveGradeProgress(snapshot, 2, cutoff)).toBeUndefined();
		expect(resolveGradeProgress(snapshot, 1, new Date('2026-04-12'))?.content).toEqual(historical.content);
		expect(resolveGradeProgress(snapshot, 1, new Date('2026-04-11'))).toBeUndefined();
	});
});
