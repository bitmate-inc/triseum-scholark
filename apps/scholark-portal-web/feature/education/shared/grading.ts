type GradingRule = {
	method: string;
	scoreMaximum: number;
	letterGradeRanges?: unknown[];
	passFailRanges?: { minimum: number; maximum: number; value: string }[];
	sectionIndexList?: string[];
	levelPoints?: Record<string, number>;
	levelList?: { points?: number }[];
};

export function isCompletionCredit(config?: GradingRule): boolean {
	if (!config || config.method !== "completion_points" || config.letterGradeRanges?.length || config.passFailRanges?.length !== 2) return false;
	const pointList = config.levelList?.map(({ points }) => points) ?? config.sectionIndexList?.map((index) => config.levelPoints?.[index]) ?? [];
	const count = pointList.length;
	return count > 0 && config.scoreMaximum === count && pointList.every((points) => points === 1)
		&& config.passFailRanges.some(({ minimum, maximum, value }) => value === "fail" && minimum === 0 && maximum === count - 1)
		&& config.passFailRanges.some(({ minimum, maximum, value }) => value === "pass" && minimum === count && maximum === count);
}

export function creditLabel(value: "pass" | "fail", isFinal: boolean) {
	return value === "pass" ? "creditEarned" : isFinal ? "creditMissing" : "creditPending";
}

export function gradePointUnits(points: number): number {
	return Math.round(points * 1_000_000);
}

export function hasUncoveredScores(pointList: number[], rangeList: { minimum: number; maximum: number }[]): boolean {
	if (!rangeList.length || !pointList.length || pointList.some((points) => !Number.isFinite(points) || points <= 0)) return false;
	const scores = new Set([0]);
	for (const points of pointList) {
		for (const score of [...scores]) {
			scores.add(score + gradePointUnits(points));
			// Limit work for large rules with many different point values.
			if (scores.size > 32768) return false;
		}
	}
	return [...scores].some((score) => !rangeList.some(({ minimum, maximum }) => gradePointUnits(minimum) <= score && score <= gradePointUnits(maximum)));
}
