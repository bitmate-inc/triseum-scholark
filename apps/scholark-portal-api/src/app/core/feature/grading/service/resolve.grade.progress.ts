import type { GameVersion } from '../../game/model/game.version.entity';
import type { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';

export function resolveGradingStructure(rule: SectionGameGradingRule, version: GameVersion) {
	if (rule.progressStructure) return rule.progressStructure;
	// Older rules predate the embedded structure. Use the runtime active when the rule was saved.
	const savedAt = rule.updatedAt ?? rule.createdAt;
	const runtime = savedAt && version.runtimeHistory?.find(({ effectiveUntil }) =>
		effectiveUntil && Date.parse(effectiveUntil) > savedAt.getTime(),
	);
	const structure = runtime ? runtime.progressStructure : version.progressStructure;
	if (structure?.schemaVersion === rule.config.progressSchemaVersion) return structure;
	return version.runtimeHistory?.find(({ progressStructure }) =>
		progressStructure?.schemaVersion === rule.config.progressSchemaVersion,
	)?.progressStructure;
}

export function resolveGradeProgress(snapshot: GameProgressSnapshot, schemaVersion: number, cutoff?: Date) {
	const current = !cutoff || (snapshot.updatedAt && snapshot.updatedAt <= cutoff) ? snapshot : undefined;
	if (current?.schemaVersion === schemaVersion) return current;

	const archived = snapshot.cutoffSnapshot;
	if (cutoff && archived?.schemaVersion === schemaVersion && new Date(archived.updatedAt) <= cutoff) {
		return { ...snapshot, ...archived, updatedAt: new Date(archived.updatedAt) };
	}

	const historical = snapshot.schemaHistory?.[schemaVersion];
	if (historical && (!cutoff || new Date(historical.updatedAt) <= cutoff)) {
		return {
			...snapshot, ...historical, schemaVersion,
			updatedAt: new Date(historical.updatedAt),
			revisionId: historical.revisionId, revisionNumber: historical.revisionNumber ?? 0,
		};
	}
	return undefined;
}
