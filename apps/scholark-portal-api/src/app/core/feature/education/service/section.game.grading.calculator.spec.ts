import type { GameProgressStructure } from '../../game/model/game.progress.structure';
import { SectionGameGradingMethod } from '../model/section.game.grading.rule.entity';
import { calculateSectionGameGrade } from './section.game.grading.calculator';

const progressStructure: GameProgressStructure = {
	schemaVersion: 1,
	sectionList: [
		{ sectionIndex: '0', label: 'Act 1', metricList: [{ key: 'points', label: 'Points', pointsPossible: 120 }] },
		{ sectionIndex: '0.0', label: 'Scene 1', metricList: [{ key: 'points', label: 'Points', pointsPossible: 60 }] },
		{ sectionIndex: '1', label: 'Act 2', metricList: [{ key: 'points', label: 'Points', pointsPossible: 40 }] },
	],
};

describe(calculateSectionGameGrade.name, () => {
	it('awards the inclusive maximum when fractional level points add up to it', () => {
		const result = calculateSectionGameGrade(1, progressStructure, {
			sectionList: [{ sectionIndex: '0', completed: true }, { sectionIndex: '1', completed: true }],
		}, {
			method: SectionGameGradingMethod.COMPLETION_POINTS,
			schemaVersion: 1, progressSchemaVersion: 1, scoreMaximum: 0.3,
			levelPoints: { '0': 0.1, '1': 0.2 }, sectionIndexList: ['0', '1'],
			passFailRanges: [{ minimum: 0.3, maximum: 0.3, value: 'pass' }],
		});
		expect(result).toMatchObject({ scoreGiven: 0.3, percentage: 100, passFail: 'pass' });
	});

	it('maps selected section points to the configured LMS maximum', () => {
		const result = calculateSectionGameGrade(1, progressStructure, {
			sectionList: [
				{ sectionIndex: '0', metrics: { points: 120 } },
				{ sectionIndex: '0.0', metrics: { points: 40.5 } },
				{ sectionIndex: '1', metrics: { points: 20 } },
			],
			summary: { completed: true },
		}, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0.0', '1'],
		});

		expect(result).toMatchObject({
			activityProgress: 'completed',
			gradingProgress: 'fully_graded',
			scoreGiven: 60.5,
			scoreMaximum: 100,
			percentage: 60.5,
		});
		expect(result.sectionResultList).toHaveLength(2);
	});

	it('keeps missing points ungraded instead of treating them as zero', () => {
		const missingMetricStructure: GameProgressStructure = {
			schemaVersion: 1,
			sectionList: [{ sectionIndex: '0', label: 'Level 1', metricList: [{ key: 'points', label: 'Points', pointsPossible: 100 }] }],
		};
		const result = calculateSectionGameGrade(1, missingMetricStructure, {
			sectionList: [{ sectionIndex: '0', metrics: { points: null } }],
			summary: { completed: true },
		}, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0'],
		});

		expect(result).toMatchObject({ scoreGiven: null, gradingProgress: 'not_ready' });
	});

	it('keeps completion unknown as not ready instead of pending', () => {
		const result = calculateSectionGameGrade(1, progressStructure, {
			sectionList: [{ sectionIndex: '0', metrics: {} }],
		}, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0'],
		});

		expect(result).toMatchObject({ activityProgress: 'unknown', gradingProgress: 'not_ready', scoreGiven: null });
	});

	it('returns a pending live score while points progress is incomplete', () => {
		const result = calculateSectionGameGrade(1, progressStructure, {
			sectionList: [{ sectionIndex: '0', metrics: { points: 25 }, completed: false }],
		}, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0'],
		});

		expect(result).toMatchObject({ activityProgress: 'in_progress', gradingProgress: 'pending' });
		expect(result.scoreGiven).toBeCloseTo(25 / 120 * 100);
	});

	it('uses the explicit completion threshold only after completion is reported', () => {
		const summaryOnlyStructure: GameProgressStructure = { schemaVersion: 1, sectionList: [] };
		const result = calculateSectionGameGrade(1, summaryOnlyStructure, {
			summary: { completionPercent: 60 },
		}, {
			completionThresholdPercent: 60,
			method: SectionGameGradingMethod.COMPLETION_THRESHOLD,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: [],
		});

		expect(result).toMatchObject({ scoreGiven: 100, gradingProgress: 'fully_graded' });
	});

	it('grades only selected level wins independently of whole-game completion and power scores', () => {
		const config = {
			completionThresholdPercent: 50,
			method: SectionGameGradingMethod.COMPLETION_THRESHOLD,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 10,
			sectionIndexList: ['0', '1'],
		};
		const progress = {
			sectionList: [{ sectionIndex: '0', completed: false, metrics: { powerScore: 2000 }, completionPercent: 100 }],
			summary: { completed: true, completionPercent: 100 },
		};
		expect(calculateSectionGameGrade(1, progressStructure, progress, config)).toMatchObject({
			scoreGiven: null, gradingProgress: 'pending', activityProgress: 'in_progress',
		});
		expect(calculateSectionGameGrade(1, progressStructure, {
			sectionList: [{ sectionIndex: '1', completed: true }],
			summary: { completed: false, completionPercent: 25 },
		}, config)).toMatchObject({
			scoreGiven: 10, gradingProgress: 'fully_graded', activityProgress: 'completed',
			sectionResultList: [{ points: 0 }, { points: 1 }],
		});
	});

	it('rejects a rule for a different source progress schema', () => {
		const result = calculateSectionGameGrade(2, progressStructure, { summary: { completed: true } }, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0'],
		});

		expect(result.gradingProgress).toBe('incompatible');
	});

	it('rejects parent and child sections selected together to prevent double-counting', () => {
		const hierarchyStructure: GameProgressStructure = {
			schemaVersion: 1,
			sectionList: [
				{ sectionIndex: '0', label: 'Act 1', metricList: [{ key: 'points', label: 'Points', pointsPossible: 100 }] },
				{ sectionIndex: '0.0', label: 'Scene 1', metricList: [{ key: 'points', label: 'Points', pointsPossible: 50 }] },
			],
		};
		const result = calculateSectionGameGrade(1, hierarchyStructure, {
			sectionList: [
				{ sectionIndex: '0', metrics: { points: 80 } },
				{ sectionIndex: '0.0', metrics: { points: 40 } },
			],
			summary: { completed: true },
		}, {
			method: SectionGameGradingMethod.POINTS,
			progressSchemaVersion: 1,
			schemaVersion: 1,
			scoreMaximum: 100,
			sectionIndexList: ['0', '0.0'],
		});

		expect(result.gradingProgress).toBe('incompatible');
	});
});

it('awards configured completion points and applies independent point ranges to a partial result', () => {
	const result = calculateSectionGameGrade(1, {
		schemaVersion: 1,
		sectionList: [
			{ sectionIndex: '0', label: 'First level', metricList: [] },
			{ sectionIndex: '1', label: 'Second level', metricList: [] },
		],
	}, {
		sectionList: [{ sectionIndex: '0', completed: true }],
	}, {
		schemaVersion: 1,
		progressSchemaVersion: 1,
		method: SectionGameGradingMethod.COMPLETION_POINTS,
		sectionIndexList: ['0', '1'],
		levelPoints: { '0': 25, '1': 75 },
		scoreMaximum: 100,
		letterGradeRanges: [{ minimum: 0, maximum: 25, value: 'F' }],
		passFailRanges: [{ minimum: 25, maximum: 100, value: 'pass' }],
	});
	expect(result).toMatchObject({
		scoreGiven: 25, percentage: 25, gradingProgress: 'pending', letterGrade: 'F', passFail: 'pass',
		sectionResultList: [{ points: 25, pointsPossible: 25 }, { points: 0, pointsPossible: 75 }],
	});
});
