import { Button } from '@repo/ui/button';
import {
	ChevronRight,
	Plus,
	Trash2,
} from 'lucide-react';

import { FormFieldLabel } from '../../components/form-field-label';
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

	function addMapping() {
		const id = crypto.randomUUID();
		onChange([...mappings, { id, eventType: '', eventSchemaVersion: '1', sectionIndex: '' }]);
		requestAnimationFrame(() => {
			const disclosure = document.getElementById(id);
			disclosure?.setAttribute('open', '');
			disclosure?.querySelector('input')?.focus();
		});
	}

	return <div className="game-event-mappings">
		<div className="game-event-mappings-heading">
			<h4>Event mappings <span>{mappings.length}</span></h4>
			<Button disabled={!targets.length || mappings.length >= 1000} onClick={addMapping} size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add mapping</Button>
		</div>
		{mappings.length === 0 && <p className="game-progress-empty">Add a mapping to update progress when a gameplay event arrives.</p>}
		{mappings.map((mapping, index) => {
			const target = targets.find((section) => section.sectionIndex === mapping.sectionIndex);
			const metrics = mapping.metrics ?? [];
			return <details id={mapping.id} key={mapping.id} className="game-event-mapping">
				<summary className="game-event-mapping-summary">
					<ChevronRight aria-hidden="true" size={16}/>
					<span><strong>{mapping.eventType || `New mapping ${index + 1}`}</strong><small>{target?.label ?? 'Choose a target section'}</small></span>
					<small>{metrics.length} {metrics.length === 1 ? 'metric' : 'metrics'}{mapping.complete ? ' · Marks complete' : ''}</small>
				</summary>
				<div className="game-event-mapping-body">
					<div className="institution-form-fields">
						<label><FormFieldLabel>Event name</FormFieldLabel><input required value={mapping.eventType} placeholder="level.complete" onChange={(event) => update(mapping.id, { eventType: event.target.value })}/></label>
						<label><FormFieldLabel>Event schema version</FormFieldLabel><input required type="number" min={1} step={1} value={mapping.eventSchemaVersion} onChange={(event) => update(mapping.id, { eventSchemaVersion: event.target.value })}/></label>
						<label><FormFieldLabel>Target section</FormFieldLabel><select required value={target ? mapping.sectionIndex : ''} onChange={(event) => update(mapping.id, { sectionIndex: event.target.value })}>
							<option value="">Select a section</option>
							{targets.map((section) => <option key={section.sectionIndex} value={section.sectionIndex}>{section.label}</option>)}
						</select></label>
					</div>
					{mapping.sectionIndex && !target && <p role="alert">This mapping’s original section is gone. Select a replacement section.</p>}
					<details open={Boolean(mapping.sectionPath || mapping.matchPath || mapping.matchValue) || undefined}>
						<summary>Conditions</summary>
						<div className="institution-form-fields">
							<label>Section field<input value={mapping.sectionPath ?? ''} placeholder="sectionIndex" onChange={(event) => update(mapping.id, { sectionPath: event.target.value })}/><span>Apply only when this field matches the target section index.</span></label>
							<label>Match field<input value={mapping.matchPath ?? ''} placeholder="outcome" onChange={(event) => update(mapping.id, { matchPath: event.target.value })}/></label>
							<label>Expected value<input value={mapping.matchValue ?? ''} placeholder="win" onChange={(event) => update(mapping.id, { matchValue: event.target.value })}/><span>When a match field is set, a blank value matches an empty string.</span></label>
						</div>
					</details>
					<label className="game-event-toggle"><input type="checkbox" checked={Boolean(mapping.complete)} onChange={(event) => update(mapping.id, { complete: event.target.checked })}/> Mark section complete</label>
					<div className="game-event-metric-heading">
						<h5>Metric updates</h5>
						<Button disabled={!target?.metricList.length || metrics.length >= 100} onClick={() => update(mapping.id, { metrics: [...metrics, { key: '', path: '', aggregate: 'latest' }] })}
							size="sm" type="button" variant="outline"><Plus aria-hidden="true" size={14}/> Add metric update</Button>
					</div>
					{metrics.map((metric, metricIndex) => {
						const validMetric = target?.metricList.some(({ key }) => key === metric.key);
						function updateMetric(patch: Partial<typeof metric>) {
							update(mapping.id, { metrics: metrics.map((item, i) => i === metricIndex ? { ...item, ...patch } : item) });
						}
						return <div key={metricIndex} className="game-event-metric institution-form-fields">
							<label><FormFieldLabel>Target metric</FormFieldLabel><select required value={validMetric ? metric.key : ''} onChange={(event) => updateMetric({ key: event.target.value })}>
								<option value="">Select a metric</option>
								{target?.metricList.filter(({ key }) => key).map(({ key, label }) => <option key={key} value={key}>{label || key}</option>)}
							</select>{metric.key && !validMetric && <span>Choose a replacement for {metric.key}.</span>}</label>
							<label><FormFieldLabel>Payload field</FormFieldLabel><input required value={metric.path} placeholder="metrics.score" onChange={(event) => updateMetric({ path: event.target.value })}/></label>
							<label>Keep<select value={metric.aggregate} onChange={(event) => updateMetric({ aggregate: event.target.value === 'maximum' ? 'maximum' : 'latest' })}><option value="latest">Latest value</option><option value="maximum">Highest value</option></select></label>
							<Button onClick={() => update(mapping.id, { metrics: metrics.filter((_, i) => i !== metricIndex) })}
								size="sm" type="button" variant="ghost"><Trash2 aria-hidden="true" size={14}/> Remove metric update</Button>
						</div>;
					})}
					<div className="game-event-actions">
						<Button onClick={() => onChange(mappings.filter(({ id }) => id !== mapping.id))} size="sm" type="button" variant="ghost"><Trash2 aria-hidden="true" size={14}/> Remove mapping</Button>
					</div>
				</div>
			</details>;
		})}
	</div>;
}
