import { Button } from '@repo/ui/button';
import {
	ChevronLeft,
	ChevronRight,
	ChevronsLeft,
	ChevronsRight
} from 'lucide-react';

export const adminTablePageSizes = [25, 50, 100] as const;

export function AdminTablePagination({
	offset, limit, total, onOffset, onLimit, loading, requestedLimit = limit,
}: {
	offset: number;
	limit: number;
	total: number;
	onOffset: (offset: number) => void;
	onLimit?: (limit: number) => void;
	loading?: boolean;
	requestedLimit?: number;
}) {
	const pendingPageSize = requestedLimit !== limit;
	const page = Math.floor(offset / limit) + 1;
	const lastPage = Math.max(1, Math.ceil(total / limit));
	const lastOffset = (lastPage - 1) * limit;
	const displayedRange = offset < total
		? `${(offset + 1).toLocaleString()}–${Math.min(offset + limit, total).toLocaleString()} of ${total.toLocaleString()}`
		: 'No results on this page';
	return <div className="table-pagination admin-table-pager">
		<span>{displayedRange}</span>
		{onLimit && <label>Rows per page<select onChange={(event) => onLimit(Number(event.target.value))} value={requestedLimit}>
			{adminTablePageSizes.map((size) => <option key={size}>{size}</option>)}
		</select></label>}
		<div aria-label="Pagination">
			<Button aria-label="First page" disabled={loading || pendingPageSize || offset === 0} onClick={() => onOffset(0)} size="icon" type="button" variant="outline"><ChevronsLeft size={16}/></Button>
			<Button aria-label="Previous page" disabled={loading || pendingPageSize || offset === 0} onClick={() => onOffset(Math.max(0, offset - limit))} size="icon" type="button" variant="outline"><ChevronLeft size={16}/></Button>
			<span>Page {page} of {lastPage}</span>
			<Button aria-label="Next page" disabled={loading || pendingPageSize || offset >= lastOffset} onClick={() => onOffset(offset + limit)} size="icon" type="button" variant="outline"><ChevronRight size={16}/></Button>
			<Button aria-label="Last page" disabled={loading || pendingPageSize || offset >= lastOffset} onClick={() => onOffset(lastOffset)} size="icon" type="button" variant="outline"><ChevronsRight size={16}/></Button>
		</div>
	</div>;
}
