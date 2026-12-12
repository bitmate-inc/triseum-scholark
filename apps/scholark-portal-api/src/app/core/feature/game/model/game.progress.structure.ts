export const POWER_SCORE_METRIC_KEY = 'powerScore';

export type GameProgressMetricDefinition = {
	key: string;
	label: string;
	pointsPossible?: number;
};

export type GameProgressSectionDefinition = {
	sectionIndex: string;
	label: string;
	metricList: GameProgressMetricDefinition[];
};

export type GameProgressEventMapping = {
	eventType: string;
	eventSchemaVersion: number;
	sectionIndex: string;
	sectionPath?: string;
	matchPath?: string;
	matchValue?: string;
	complete?: boolean;
	metrics?: { key: string; path: string; aggregate: 'latest' | 'maximum' }[];
};

export type GameProgressStructure = {
	eventMappings?: GameProgressEventMapping[];
	schemaVersion: number;
	sectionList: GameProgressSectionDefinition[];
};

const sectionIndexPattern = /^(0|[1-9]\d*)(\.(0|[1-9]\d*))*$/;

export function getParentSectionIndex(sectionIndex: string): string | undefined {
	const separatorIndex = sectionIndex.lastIndexOf('.');
	return separatorIndex < 0 ? undefined : sectionIndex.slice(0, separatorIndex);
}

export function validateGameProgressStructure(structure: GameProgressStructure): string | undefined {
	if (!Number.isInteger(structure.schemaVersion) || structure.schemaVersion < 1) {
		return 'Progress structure schema version must be a positive integer.';
	}
	if (!Array.isArray(structure.sectionList) || structure.sectionList.length > 1000) {
		return 'Progress structure must contain at most 1000 sections.';
	}

	const sectionByIndex = new Map<string, GameProgressSectionDefinition>();
	for (const section of structure.sectionList) {
		if (!sectionIndexPattern.test(section.sectionIndex)) {
			return `Invalid section index: ${section.sectionIndex}.`;
		}
		if (!section.label.trim() || section.label.length > 200) {
			return `Section ${section.sectionIndex} must have a non-empty label of at most 200 characters.`;
		}
		if (sectionByIndex.has(section.sectionIndex)) {
			return `Duplicate section index: ${section.sectionIndex}.`;
		}
		if (!Array.isArray(section.metricList) || section.metricList.length > 100) {
			return `Section ${section.sectionIndex} must contain at most 100 metric definitions.`;
		}

		const metricKeySet = new Set<string>();
		for (const metric of section.metricList) {
			if (!metric.key.trim() || metric.key.length > 120 || !metric.label.trim() || metric.label.length > 200) {
				return `Section ${section.sectionIndex} contains an invalid metric definition.`;
			}
			if (metricKeySet.has(metric.key)) {
				return `Section ${section.sectionIndex} has duplicate metric key ${metric.key}.`;
			}
			if (metric.key === POWER_SCORE_METRIC_KEY && metric.pointsPossible !== undefined) {
				return 'The legacy power score metric does not have a fixed points maximum.';
			}
			if (metric.pointsPossible !== undefined
				&& (!Number.isFinite(metric.pointsPossible) || metric.pointsPossible <= 0)) {
				return `Metric ${metric.key} must have a positive possible-points value.`;
			}
			metricKeySet.add(metric.key);
		}

		sectionByIndex.set(section.sectionIndex, section);
	}

	for (const section of structure.sectionList) {
		const parentSectionIndex = getParentSectionIndex(section.sectionIndex);
		if (parentSectionIndex && !sectionByIndex.has(parentSectionIndex)) {
			return `Section ${section.sectionIndex} is missing parent ${parentSectionIndex}.`;
		}
	}

	if (structure.eventMappings != null && !Array.isArray(structure.eventMappings)) {
		return 'Progress event mappings must be an array.';
	}
	for (const mapping of structure.eventMappings ?? []) {
		if (!mapping || typeof mapping.eventType !== 'string' || typeof mapping.sectionIndex !== 'string'
			|| (mapping.metrics != null && !Array.isArray(mapping.metrics))) {
			return 'Progress event mappings must define a valid event and section.';
		}
		const section = sectionByIndex.get(mapping.sectionIndex);
		if (!section || !mapping.eventType.trim() || !Number.isInteger(mapping.eventSchemaVersion)
			|| mapping.eventSchemaVersion < 1 || (mapping.matchPath == null) !== (mapping.matchValue == null)
			|| (!mapping.complete && !mapping.metrics?.length)
			|| mapping.metrics?.some((metric) => !metric || typeof metric.path !== 'string'
				|| !/^[\w-]+(?:\.[\w-]+)*$/.test(metric.path) || !['latest', 'maximum'].includes(metric.aggregate)
				|| !section.metricList.some((target) => target.key === metric.key))
			|| new Set(mapping.metrics?.map(({ key }) => key)).size !== (mapping.metrics?.length ?? 0)) {
			return 'Progress event mappings must identify an event, a configured section, and valid metric or completion targets.';
		}
	}

	return undefined;
}