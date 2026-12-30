import { Button } from '@repo/ui/button';
import { Modal } from '@repo/ui/modal';
import {
	ArrowUpRight,
	Search,
	X
} from 'lucide-react';
import {
	useEffect,
	useRef,
	useState
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';

import { useAdminNavigation } from '../lib/admin-navigation';
import {
	type AdminRecord,
	type AdminRecordKind,
	adminRecordKinds,
	adminRecordLabels,
	getAdminRecord,
	searchAdminRecords,
} from '../lib/admin-record-search';
import { useEducationNavigation } from '../lib/education-navigation';
import { useDebouncedSearch } from '../lib/use-debounced-search';
import { AdminListStatus } from './admin-list-status';
import { FormFieldLabel } from './form-field-label';

type SearchGroup = { kind: AdminRecordKind; records: AdminRecord[]; total: number; error?: boolean };

function RecordSearch({
	kind, institutionId, activeOnly, onPick, onClose,
}: {
	kind?: AdminRecordKind;
	institutionId?: string;
	activeOnly?: boolean;
	onPick?: (record: AdminRecord) => void;
	onClose: () => void;
}) {
	const [search, setSearch] = useState('');
	const [category, setCategory] = useState<AdminRecordKind | ''>(kind ?? '');
	const debounced = useDebouncedSearch(search);
	const [result, setResult] = useState<{ query: string; category: string; reload: number; institutionId?: string; activeOnly?: boolean; groups: SearchGroup[] }>();
	const [reload, setReload] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);
	const { fromHere: admin } = useAdminNavigation();
	const { fromHere: education } = useEducationNavigation();
	const previousResult = result?.institutionId === institutionId && result?.activeOnly === activeOnly ? result : undefined;
	const pending = search.trim() !== debounced || previousResult?.query !== debounced || previousResult?.category !== category || previousResult?.reload !== reload;
	const canSearch = Boolean(kind || search.trim().length >= 2);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	useEffect(() => {
		if (!canSearch || search.trim() !== debounced) return;
		const controller = new AbortController();
		const kinds = category ? [category] : adminRecordKinds;
		void Promise.all(kinds.map(async (type): Promise<SearchGroup> => {
			try {
				return { kind: type, ...await searchAdminRecords(type, debounced, category ? 12 : 5, controller.signal, institutionId, activeOnly) };
			} catch {
				return { kind: type, records: [], total: 0, error: true };
			}
		})).then((groups) => {
			if (!controller.signal.aborted) setResult({ query: debounced, category, reload, institutionId, activeOnly, groups });
		});
		return () => controller.abort();
	}, [activeOnly, canSearch, category, debounced, institutionId, reload, search]);

	const groups = canSearch ? previousResult?.groups ?? [] : [];
	const rowCount = groups.reduce((count, group) => count + group.records.length, 0);
	return (
		<div className="admin-record-search">
			<label className="search-field">
				<Search aria-hidden="true" size={17}/>
				<input aria-label={kind ? 'Search ' + adminRecordLabels[kind].toLowerCase() : 'Search admin records'}
					maxLength={200} onChange={(event) => setSearch(event.target.value)} placeholder={kind ? 'Search by name or code' : 'Search by name, email, ticket reference, or code'}
					ref={inputRef} type="search" value={search}/>
			</label>
			{!kind && <div aria-label="Record type" className="admin-search-kinds" role="group">
				<Button aria-pressed={!category} onClick={() => setCategory('')} size="sm" type="button" variant={!category ? 'default' : 'outline'}>All</Button>
				{adminRecordKinds.map((value) => <Button aria-pressed={category === value} key={value} onClick={() => setCategory(value)}
					size="sm" type="button" variant={category === value ? 'default' : 'outline'}>{adminRecordLabels[value]}</Button>)}
			</div>}
			<div className="admin-search-results admin-list-region" aria-busy={canSearch && pending}>
				{!canSearch && <p>Enter at least two characters to find a record.</p>}
				{canSearch && pending && (rowCount ? <AdminListStatus loading rowCount={rowCount} label="search results"/> : <p role="status">Searching…</p>)}
				{!pending && groups.length > 0 && !groups.some((group) => group.records.length || group.error) && <p role="status">No matching records.</p>}
				{groups.filter((group) => group.records.length || (!pending && group.error)).map((group) => (
					<section key={group.kind} inert={pending}>
						<h3>{adminRecordLabels[group.kind]} {!group.error && <small>{group.total}</small>}</h3>
						{group.error ? <p role="alert">Couldn’t load results. <button onClick={() => setReload((value) => value + 1)} type="button">Retry</button></p> : <ul>
							{group.records.map((record) => <li key={record.id}>
								{onPick ? <button className="admin-search-record" onClick={() => onPick(record)} type="button"><RecordText record={record}/></button>
									: <Link className="admin-search-record" onClick={onClose} state={{ ...admin, ...education }} to={record.path}><RecordText record={record}/><ArrowUpRight aria-hidden="true" size={15}/></Link>}
							</li>)}
						</ul>}
						{group.total > group.records.length && (onPick || group.kind === 'sections'
							? <small>Refine your search to see other matches.</small>
							: <Link className="admin-search-more" onClick={onClose} state={{ ...admin, ...education }}
								to={`/${group.kind}?q=${encodeURIComponent(previousResult?.query ?? '')}`}>View all {group.total} matches</Link>)}
					</section>
				))}
			</div>
		</div>
	);
}

function RecordText({ record }: { record: AdminRecord }) {
	return <span><strong>{record.label}</strong><small>{record.detail}</small></span>;
}

export function AdminQuickFind() {
	const [open, setOpen] = useState(false);
	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if ((!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
			event.preventDefault();
			setOpen(true);
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, []);
	return <>
		<Button aria-label="Find records" className="admin-quick-find-button" onClick={() => setOpen(true)} size="sm" type="button" variant="outline">
			<Search aria-hidden="true" size={16}/><span>Find records</span>
		</Button>
		{open && <Modal className="admin-find-modal" title="Find records" closeLabel="Close record search" onClose={() => setOpen(false)}>
			<RecordSearch onClose={() => setOpen(false)}/>
		</Modal>}
	</>;
}

export function AdminRecordPicker({
	kind, label, value, selectedLabel, emptyLabel, institutionId, activeOnly, clearable, disabled, required = false, onChange,
}: {
	kind: AdminRecordKind;
	label: string;
	value: string;
	selectedLabel?: string;
	emptyLabel: string;
	institutionId?: string;
	activeOnly?: boolean;
	clearable?: boolean;
	disabled?: boolean;
	required?: boolean;
	onChange: (record: AdminRecord | undefined) => void;
}) {
	const [open, setOpen] = useState(false);
	const [record, setRecord] = useState<AdminRecord>();
	useEffect(() => {
		if (!value || selectedLabel) return;
		const controller = new AbortController();
		void getAdminRecord(kind, value, controller.signal).then((found) => {
			if (!controller.signal.aborted) setRecord(found);
		}).catch(() => undefined);
		return () => controller.abort();
	}, [kind, selectedLabel, value]);
	const display = value ? selectedLabel ?? (record?.id === value ? record.label : 'Selected ' + label.toLowerCase()) : emptyLabel;
	return <div className="admin-record-picker">
		<FormFieldLabel required={required}>{label}</FormFieldLabel>
		<div>
			<Button aria-label={`${label}: ${display}`} className="admin-record-picker-open" disabled={disabled} onClick={() => setOpen(true)} size="sm" type="button" variant="outline">
				<Search aria-hidden="true" size={14}/><span>{display}</span>
			</Button>
			{clearable && value && <Button aria-label={`Clear ${label.toLowerCase()}`} disabled={disabled} onClick={() => onChange(undefined)}
				size="icon" type="button" variant="ghost"><X aria-hidden="true" size={15}/></Button>}
		</div>
		{open && createPortal(<Modal className="admin-find-modal" title={`Find ${adminRecordLabels[kind].toLowerCase()}`} closeLabel="Close record picker" onClose={() => setOpen(false)}>
			<RecordSearch activeOnly={activeOnly} institutionId={institutionId} kind={kind} onClose={() => setOpen(false)} onPick={(next) => {
				setRecord(next);
				onChange(next);
				setOpen(false);
			}}/>
		</Modal>, document.body)}
	</div>;
}
