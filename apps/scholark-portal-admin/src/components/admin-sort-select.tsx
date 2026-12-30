import {
	type AdminSortOptions,
	directorySortOptions,
	getAdminSort,
	type SortField
} from '../lib/admin-sort';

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

export type TableSort = { sort: string; setSort: (value: string) => void };

export function directorySorting(
	params: URLSearchParams, update: (values: Record<string, string>) => void,
	lastSort: string | undefined, defaultSort: string, ...fields: SortField[]
) {
	const choices = directorySortOptions(...fields);
	const options: AdminSortOptions = defaultSort ? choices : [['', 'Newest added'], ...choices];
	const requested = getAdminSort(params.get('sort'), options) || defaultSort;
	const sort = lastSort ?? requested;
	const setSort = (value: string) => update({ sort: value, offset: '', page: '' });
	return {
		requested,
		table: { sort, setSort },
		select: <AdminSortSelect options={options} value={sort} onChange={setSort}/>,
	};
}
