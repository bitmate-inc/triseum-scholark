import type { AdminSortOptions } from '../lib/admin-sort';

export function AdminSortSelect({ options, value, onChange, label = 'Sort by', className = 'status-filter' }: {
	options: AdminSortOptions;
	value: string;
	onChange: (value: string) => void;
	label?: string;
	className?: string;
}) {
	return <label className={className}>
		<span>{label}</span>
		<select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
			{options.map(([option, name]) => <option key={option} value={option}>{name}</option>)}
		</select>
	</label>;
}
