import { Button } from '@repo/ui/button';
import {
	ChevronLeft,
	ChevronRight,
	ChevronsLeft,
	ChevronsRight
} from 'lucide-react';
import {
	type ReactNode,
	useEffect,
	useRef,
	useState
} from 'react';

export const adminTablePageSizes = [25, 50, 100] as const;
const preference = 'scholark.admin.rows';

export function useAdminPageSize(value: string | null) {
	const [preferred] = useState(() => {
		try {
			return localStorage.getItem(preference);
		} catch {
			return null;
		}
	});
	return adminTablePageSizes.find((size) => size === Number(value ?? preferred)) ?? adminTablePageSizes[0];
}

export function AdminTablePagination({
	offset, limit, total, onOffset, onLimit, loading, requestedLimit = limit, children, ready = true,
}: {
	offset: number;
	limit: number;
	total: number;
	onOffset: (offset: number) => void;
	onLimit?: (limit: number) => void;
	loading?: boolean;
	requestedLimit?: number;
	children?: ReactNode;
	ready?: boolean;
}) {
	const top = useRef<HTMLDivElement>(null);
	const target = useRef<number | null>(null);
	const pendingSize = useRef<number | null>(null);
	const page = Math.floor(offset / limit) + 1;
	const lastPage = Math.max(1, Math.ceil(total / limit));
	const lastOffset = (lastPage - 1) * limit;
	const disabled = !ready || loading || requestedLimit !== limit;
	const outOfRange = ready && offset > lastOffset;
	const recovering = outOfRange && !disabled;

	useEffect(() => {
		if (disabled) return;
		if (outOfRange) {
			onOffset(lastOffset);
			return;
		}
		if (target.current === offset) {
			target.current = null;
			if ((top.current?.getBoundingClientRect().top ?? 0) < 60) {
				top.current?.scrollIntoView({ block: 'start' });
				top.current?.focus({ preventScroll: true });
			}
		}
		if (pendingSize.current === limit) {
			pendingSize.current = null;
			try {
				localStorage.setItem(preference, String(limit));
			} catch {
				// Pagination also works when storage is disabled.
			}
		}
	}, [disabled, lastOffset, limit, offset, onOffset, outOfRange]);

	function go(next: number) {
		if (disabled || next === offset) return;
		target.current = next;
		onOffset(next);
	}

	function controls(bottom: boolean) {
		return <div aria-label={bottom ? 'Bottom pagination' : 'Pagination'} role="group">
			<Button aria-label="First page" disabled={disabled || offset === 0} onClick={() => go(0)} size="icon" type="button" variant="outline"><ChevronsLeft size={16}/></Button>
			<Button aria-label="Previous page" disabled={disabled || offset === 0} onClick={() => go(Math.max(0, offset - limit))} size="icon" type="button" variant="outline"><ChevronLeft size={16}/></Button>
			{lastPage > 5 ? <form key={page} className="admin-page-jump" onSubmit={(event) => {
				event.preventDefault();
				const next = Number(new FormData(event.currentTarget).get('page'));
				if (Number.isInteger(next) && next > 0 && next <= lastPage) go((next - 1) * limit);
			}}>
				Page <input aria-label="Go to page" name="page" type="number" min={1} max={lastPage} required disabled={disabled}
					defaultValue={page} onFocus={(event) => event.target.select()} onBlur={(event) => { event.currentTarget.value = String(page); }}/> of {lastPage}
			</form> : <span>Page {page} of {lastPage}</span>}
			<Button aria-label="Next page" disabled={disabled || offset >= lastOffset} onClick={() => go(offset + limit)} size="icon" type="button" variant="outline"><ChevronRight size={16}/></Button>
			<Button aria-label="Last page" disabled={disabled || offset >= lastOffset} onClick={() => go(lastOffset)} size="icon" type="button" variant="outline"><ChevronsRight size={16}/></Button>
		</div>;
	}

	return <>
		<div className="table-pagination admin-table-pager" ref={top} data-ready={ready} tabIndex={-1}>
			<span aria-live="polite">{recovering ? 'Finding last page…' : outOfRange ? 'Page unavailable' : total
				? `${(offset + 1).toLocaleString()}–${Math.min(offset + limit, total).toLocaleString()} of ${total.toLocaleString()}`
				: '0 results'}</span>
			{onLimit && <label>Rows per page<select onChange={(event) => {
				const size = Number(event.target.value);
				pendingSize.current = size;
				onLimit(size);
			}} value={limit} disabled={loading && !ready}>
				{adminTablePageSizes.map((size) => <option key={size}>{size}</option>)}
			</select></label>}
			{lastPage > 1 && !outOfRange && controls(false)}
		</div>
		{recovering ? <div className="table-loading" role="status" aria-label="Loading last page"/> : children}
		{children && lastPage > 1 && !outOfRange && <div className="table-pagination admin-table-pager admin-table-bottom">{controls(true)}</div>}
	</>;
}
