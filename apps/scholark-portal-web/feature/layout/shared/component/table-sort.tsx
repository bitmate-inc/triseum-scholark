import {
	ArrowDown,
	ArrowUp,
	ChevronsUpDown
} from "lucide-react";
import { useTranslations } from "next-intl";

import styles from "../../../../asset/style/portal.module.css";

type Sorting<T extends string> = {
	field: T;
	ascending: boolean;
	onSort: (field: T, ascending: boolean) => void;
};

export function SortHeader<T extends string>({ column, label, field, ascending, onSort, defaultAscending = false }: Sorting<T> & {
	column: T;
	label: string;
	defaultAscending?: boolean;
}) {
	const active = field === column;
	const Icon = !active ? ChevronsUpDown : ascending ? ArrowUp : ArrowDown;
	return <th scope="col" aria-sort={active ? ascending ? "ascending" : "descending" : "none"}>
		<button type="button" onClick={() => onSort(column, active ? !ascending : defaultAscending)}>
			{label}<Icon aria-hidden="true"/>
		</button>
	</th>;
}

export function MobileSort<T extends string>({ columnList, field, ascending, onSort }: Sorting<T> & {
	columnList: readonly { column: T; label: string }[];
}) {
	const t = useTranslations("tableSort");
	return <select className={styles.mobileSort} aria-label={t("sortBy")} value={field + (ascending ? "-asc" : "-desc")}
		onChange={(event) => {
			const value = event.target.value;
			const selected = columnList.find(({ column }) => value === column + "-asc" || value === column + "-desc");
			if (selected) onSort(selected.column, value.endsWith("-asc"));
		}}>
		{columnList.map(({ column, label }) => <optgroup key={column} label={label}>
			<option value={column + "-asc"}>{label} ↑ {t("asc")}</option>
			<option value={column + "-desc"}>{label} ↓ {t("desc")}</option>
		</optgroup>)}
	</select>;
}
