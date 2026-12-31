import type { GameProgressStructure } from '../../game/model/game.progress.structure';
import type { GameProgressSnapshotContent } from '../../gameplay/model/game.progress.snapshot.entity';
import type {
	GameGradeActivityProgress,
	GameGradeResultContent,
	GameGradeSectionResult,
} from '../model/game.grade.result.entity';
import { SectionGameGradingMethod, type SectionGameGradingRuleConfig } from '../model/section.game.grading.rule.entity';

const POINT_SCALE = 1_000_000;

export function gradePointUnits(points: number): number {
	const units = Math.round(points * POINT_SCALE);
	return units / POINT_SCALE === points ? units : Number.NaN;
}

export function calculateSectionGameGrade(
	progressSchemaVersion: number,
	progressStructure: GameProgressStructure | undefined,
	progressContent: GameProgressSnapshotContent,
	config: SectionGameGradingRuleConfig,
): GameGradeResultContent {
	return applyGradePointRanges(calculateGrade(progressSchemaVersion, progressStructure, progressContent, config), config);
}

export function applyGradePointRanges(result: GameGradeResultContent, config: SectionGameGradingRuleConfig): GameGradeResultContent {
	if (result.scoreGiven == null) return result;
	const score = Math.round(result.scoreGiven * POINT_SCALE);
	const match = <T>(ranges: { minimum: number; maximum: number; value: T }[] | undefined) =>
		ranges?.find(({ minimum, maximum }) => Math.round(minimum * POINT_SCALE) <= score && score <= Math.round(maximum * POINT_SCALE))?.value;
	const letterGrade = match(config.letterGradeRanges);
	const passFail = match(config.passFailRanges);
	return { ...result, ...(letterGrade && { letterGrade }), ...(passFail && { passFail }) };
}

function calculateGrade(
	progressSchemaVersion: number,
	progressStructure: GameProgressStructure | undefined,
	progressContent: GameProgressSnapshotContent,
	config: SectionGameGradingRuleConfig,
): GameGradeResultContent {
	const progressSectionList = progressContent.sectionList ?? [];
	const sectionDefinitionList = progressStructure?.sectionList ?? [];
	const selectedSectionDefinitionList = sectionDefinitionList.filter((section) =>
		config.sectionIndexList.includes(section.sectionIndex),
	);
	const progressSectionByIndex = new Map(progressSectionList.map((section) => [section.sectionIndex, section]));
	const selectedProgressSectionList = progressSectionList.filter((section) =>
		config.sectionIndexList.includes(section.sectionIndex),
	);
	const activityProgress = resolveActivityProgress(progressContent, selectedProgressSectionList);
	const result: GameGradeResultContent = {
		activityProgress,
		scoreGiven: null,
		scoreMaximum: config.scoreMaximum,
		percentage: null,
		gradingProgress: 'not_ready',
		sectionResultList: [],
	};

	if (!progressStructure
		|| progressSchemaVersion !== config.progressSchemaVersion
		|| progressSchemaVersion !== progressStructure.schemaVersion
		|| config.sectionIndexList.some((sectionIndex) => !sectionDefinitionList.some((section) => section.sectionIndex === sectionIndex))
		|| (config.method === SectionGameGradingMethod.POINTS && config.sectionIndexList.length === 0)) {
		result.gradingProgress = 'incompatible';
		return result;
	}
	if (hasOverlappingSectionSelection(config.sectionIndexList)) {
		result.gradingProgress = 'incompatible';
		return result;
	}

	if (config.method === SectionGameGradingMethod.COMPLETION_THRESHOLD) {
		if (config.sectionIndexList.length === 0) {
			return calculateCompletionThresholdGrade(progressContent, config, result);
		}
		const wonCount = config.sectionIndexList.filter((index) => progressSectionByIndex.get(index)?.completed === true).length;
		const completionPercent = wonCount / config.sectionIndexList.length * 100;
		const threshold = config.completionThresholdPercent;
		if (threshold === undefined) {
			return { ...result, gradingProgress: 'incompatible' };
		}
		const complete = completionPercent >= threshold;
		return {
			...result,
			activityProgress: complete ? 'completed' : 'in_progress',
			gradingProgress: complete ? 'fully_graded' : 'pending',
			scoreGiven: complete ? config.scoreMaximum : null,
			percentage: complete ? 100 : null,
			sectionResultList: selectedSectionDefinitionList.map(({ sectionIndex, label }) => {
				const won = progressSectionByIndex.get(sectionIndex)?.completed === true;
				return { sectionIndex, label, points: Number(won), pointsPossible: 1, percentage: won ? 100 : 0 };
			}),
		};
	}

	if (config.method === SectionGameGradingMethod.COMPLETION_POINTS) {
		const sectionResultList = selectedSectionDefinitionList.map(({ sectionIndex, label }) => {
			const pointsPossible = config.levelPoints?.[sectionIndex] ?? 0;
			const completed = progressSectionByIndex.get(sectionIndex)?.completed === true;
			return { sectionIndex, label, pointsPossible, points: completed ? pointsPossible : 0, percentage: completed ? 100 : 0 };
		});
		const scoreUnits = sectionResultList.reduce((total, section) => total + Math.round(section.points * POINT_SCALE), 0);
		const scoreGiven = scoreUnits / POINT_SCALE;
		const completed = sectionResultList.every((section) => section.percentage === 100);
		return {
			...result, sectionResultList, scoreGiven, percentage: scoreUnits / Math.round(config.scoreMaximum * POINT_SCALE) * 100,
			activityProgress: completed ? 'completed' : 'in_progress',
			gradingProgress: completed ? 'fully_graded' : 'pending',
		};
	}

	const sectionResultList: GameGradeSectionResult[] = [];
	for (const sectionDefinition of selectedSectionDefinitionList) {
		const progressSection = progressSectionByIndex.get(sectionDefinition.sectionIndex);
		if (!progressSection) {
			return result;
		}
		const gradeMetricDefinitionList = sectionDefinition.metricList.filter((metric) => metric.pointsPossible !== undefined);
		if (gradeMetricDefinitionList.length === 0) {
			result.gradingProgress = 'incompatible';
			return result;
		}

		let sectionPoints = 0;
		let sectionPointsPossible = 0;
		for (const metricDefinition of gradeMetricDefinitionList) {
			const metricValue = progressSection.metrics?.[metricDefinition.key];
			if (typeof metricValue !== 'number' || !Number.isFinite(metricValue) || metricDefinition.pointsPossible === undefined
				|| metricValue < 0 || metricValue > metricDefinition.pointsPossible) {
				return result;
			}
			sectionPoints += metricValue;
			sectionPointsPossible += metricDefinition.pointsPossible;
		}

		if (!Number.isFinite(sectionPoints) || !Number.isFinite(sectionPointsPossible)) {
			return result;
		}

		sectionResultList.push({
			sectionIndex: sectionDefinition.sectionIndex,
			label: sectionDefinition.label,
			points: sectionPoints,
			pointsPossible: sectionPointsPossible,
			percentage: sectionPoints / sectionPointsPossible * 100,
		});
	}

	const points = sectionResultList.reduce((total, section) => total + section.points, 0);
	const pointsPossible = sectionResultList.reduce((total, section) => total + section.pointsPossible, 0);
	const percentage = points / pointsPossible * 100;
	if (!Number.isFinite(pointsPossible) || !Number.isFinite(percentage) || !Number.isFinite(percentage / 100 * config.scoreMaximum)) {
		return result;
	}
	const complete = activityProgress === 'completed';
	result.sectionResultList = sectionResultList;
	result.percentage = percentage;
	result.scoreGiven = percentage / 100 * config.scoreMaximum;
	result.gradingProgress = complete ? 'fully_graded' : 'pending';
	return result;
}

function hasOverlappingSectionSelection(sectionIndexList: string[]): boolean {
	return sectionIndexList.some((sectionIndex) => sectionIndexList.some((parentSectionIndex) =>
		sectionIndex !== parentSectionIndex && sectionIndex.startsWith(`${parentSectionIndex}.`),
	));
}

function calculateCompletionThresholdGrade(
	progressContent: GameProgressSnapshotContent,
	config: SectionGameGradingRuleConfig,
	result: GameGradeResultContent,
): GameGradeResultContent {
	const completionPercent = progressContent.summary?.completionPercent;
	if (typeof completionPercent !== 'number' || !Number.isFinite(completionPercent)
		|| config.completionThresholdPercent === undefined) {
		return result;
	}
	if (progressContent.summary?.completed === undefined || progressContent.summary.completed === null) {
		result.activityProgress = completionPercent >= config.completionThresholdPercent ? 'completed' : 'in_progress';
	}
	if (result.activityProgress === 'unknown') {
		return result;
	}
	if (result.activityProgress !== 'completed') {
		result.gradingProgress = 'pending';
		return result;
	}

	result.scoreGiven = completionPercent >= config.completionThresholdPercent ? config.scoreMaximum : 0;
	result.percentage = result.scoreGiven / config.scoreMaximum * 100;
	result.gradingProgress = 'fully_graded';
	return result;
}

function resolveActivityProgress(
	progressContent: GameProgressSnapshotContent,
	sectionList: NonNullable<GameProgressSnapshotContent['sectionList']>,
): GameGradeActivityProgress {
	if (progressContent.summary?.completed !== undefined && progressContent.summary.completed !== null) {
		return progressContent.summary.completed ? 'completed' : 'in_progress';
	}
	if (sectionList.length && sectionList.every((section) => section.completed === true)) {
		return 'completed';
	}
	if (sectionList.some((section) => section.completed === false
		|| section.completionPercent != null
		|| Object.values(section.metrics ?? {}).some((metricValue) => metricValue !== null))) {
		return 'in_progress';
	}
	return 'unknown';
}