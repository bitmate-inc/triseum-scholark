import type { AdminGameProgressStructure } from '../../lib/admin-api';

type Mapping = NonNullable<AdminGameProgressStructure['eventMappings']>[number];
export type MappingDraft = Omit<Mapping, 'eventSchemaVersion'> & { id: string; eventSchemaVersion: string };

export function EventMappingFields({ mappings, onChange, targets }: {
	mappings: MappingDraft[];
	onChange: (mappings: MappingDraft[]) => void;
	targets: AdminGameProgressStructure['sectionList'];
}) {
	function update(id: string, patch: Partial<MappingDraft>) {
		onChange(mappings.map((mapping) => mapping.id === id ? { ...mapping, ...patch } : mapping));
	}

	return <fieldset className="game-event-mappings">
		<legend>Event-to-progress mappings</legend>
		{mappings.map((mapping, index) => {
			const target = targets.find((section) => section.sectionIndex === mapping.sectionIndex);
			const metrics = mapping.metrics ?? [];
			return <fieldset key={mapping.id} className="game-event-mapping">
				<legend>Mapping {index + 1}</legend>
				<div className="institution-form-fields">
					<label>Event name<input required value={mapping.eventType} placeholder="level.complete" onChange={(event) => update(mapping.id, { eventType: event.target.value })}/></label>
					<label>Event schema version<input required type="number" min={1} step={1} value={mapping.eventSchemaVersion} onChange={(event) => update(mapping.id, { eventSchemaVersion: event.target.value })}/></label>
					<label>Target level<select required value={target ? mapping.sectionIndex : ''} onChange={(event) => update(mapping.id, { sectionIndex: event.target.value })}>
						<option value="">Select a level</option>
						{targets.map((section) => <option key={section.sectionIndex} value={section.sectionIndex}>{section.label}</option>)}
					</select></label>
				</div>
				{mapping.sectionIndex && !target && <p role="alert">This mapping’s original level is gone. Select a replacement level.</p>}
				<details open={Boolean(mapping.sectionPath || mapping.matchPath || mapping.matchValue) || undefined}>
					<summary>Conditions</summary>
					<div className="institution-form-fields">
						<label>Level field<input value={mapping.sectionPath ?? ''} placeholder="sectionIndex" onChange={(event) => update(mapping.id, { sectionPath: event.target.value })}/><span>Apply only when this field matches the target level index.</span></label>
						<label>Match field<input value={mapping.matchPath ?? ''} placeholder="outcome" onChange={(event) => update(mapping.id, { matchPath: event.target.value })}/></label>
						<label>Expected value<input value={mapping.matchValue ?? ''} placeholder="win" onChange={(event) => update(mapping.id, { matchValue: event.target.value })}/><span>When a match field is set, a blank value matches an empty string.</span></label>
					</div>
				</details>
				<label className="game-event-toggle"><input type="checkbox" checked={Boolean(mapping.complete)} onChange={(event) => update(mapping.id, { complete: event.target.checked })}/> Mark level complete</label>
				{metrics.map((metric, metricIndex) => {
					const validMetric = target?.metricList.some(({ key }) => key === metric.key);
					function updateMetric(patch: Partial<typeof metric>) {
						update(mapping.id, { metrics: metrics.map((item, i) => i === metricIndex ? { ...item, ...patch } : item) });
					}
					return <div key={metricIndex} className="game-event-metric institution-form-fields">
						<label>Target metric<select required value={validMetric ? metric.key : ''} onChange={(event) => updateMetric({ key: event.target.value })}>
							<option value="">Select a metric</option>
							{target?.metricList.filter(({ key }) => key).map(({ key, label }) => <option key={key} value={key}>{label || key}</option>)}
						</select>{metric.key && !validMetric && <span>Choose a replacement for {metric.key}.</span>}</label>
						<label>Payload field<input required value={metric.path} placeholder="metrics.score" onChange={(event) => updateMetric({ path: event.target.value })}/></label>
						<label>Keep<select value={metric.aggregate} onChange={(event) => updateMetric({ aggregate: event.target.value === 'maximum' ? 'maximum' : 'latest' })}><option value="latest">Latest value</option><option value="maximum">Highest value</option></select></label>
						<button type="button" onClick={() => update(mapping.id, { metrics: metrics.filter((_, i) => i !== metricIndex) })}>Remove metric</button>
					</div>;
				})}
				<div className="game-event-actions">
					<button type="button" disabled={!target?.metricList.length || metrics.length >= 100} onClick={() => update(mapping.id, { metrics: [...metrics, { key: '', path: '', aggregate: 'latest' }] })}>Add metric</button>
					<button type="button" onClick={() => onChange(mappings.filter(({ id }) => id !== mapping.id))}>Remove mapping</button>
				</div>
			</fieldset>;
		})}
		<button type="button" disabled={!targets.length || mappings.length >= 1000} onClick={() => onChange([...mappings, { id: crypto.randomUUID(), eventType: '', eventSchemaVersion: '1', sectionIndex: '' }])}>Add mapping</button>
	</fieldset>;
}
