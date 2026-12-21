import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown
} from 'lucide-react';
import type { ReactNode } from 'react';

export type EducationColumn<Item> = {
	label: string;
	cell: (record: Item) => ReactNode;
	sort?: readonly [ascending: string, descending: string];
};

export function EducationTable<Item>({ label, columns, records, getId, sort = '', setSort }: {
	label: string;
	columns: EducationColumn<Item>[];
	records: Item[];
	getId: (record: Item) => string;
	sort?: string;
	setSort?: (sort: string) => void;
}) {
	return <table aria-label={label} className="education-table">
		<thead><tr>{columns.map(({ label, sort: order }) => {
			const direction = order && (sort === order[0] ? 'ascending' : sort === order[1] ? 'descending' : undefined);
			const SortIcon = direction === 'ascending' ? ArrowUp : direction === 'descending' ? ArrowDown : ArrowUpDown;
			return <th aria-sort={direction} key={label} scope="col">
				{order && setSort ? <button type="button" aria-label={`Sort by ${label}`} onClick={() => setSort(direction === 'ascending' ? order[1] : order[0])}>
					{label}<SortIcon aria-hidden="true" size={13}/>
				</button> : label}
			</th>;
		})}</tr></thead>
		<tbody>{records.map((record) => <tr key={getId(record)}>{columns.map(({ label, cell }) => <td key={label}>
			<span className="education-cell-caption" aria-hidden="true">{label}</span>
			{cell(record)}
		</td>)}</tr>)}</tbody>
	</table>;
}
