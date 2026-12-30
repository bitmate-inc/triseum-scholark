import { Button } from '@repo/ui/button';
import { AlertCircle, LoaderCircle } from 'lucide-react';

export type AdminListPage<Result> = Result & { offset: number; limit: number; sort?: string };

export function AdminListStatus({ loading, rowCount, label, error, onRetry }: {
	loading: boolean;
	rowCount?: number;
	label: string;
	error?: string;
	onRetry?: () => void;
}) {
	if (loading) {
		if (rowCount === 0) return <div className="empty-state admin-empty-updating" role="status" aria-label={`Updating ${label}`}>
			<LoaderCircle aria-hidden="true" size={18}/> Updating…
		</div>;
		return rowCount !== undefined
			? <div className="admin-list-updating" role="status" aria-label={`Updating ${label}`}><LoaderCircle aria-hidden="true" size={14}/> Updating…</div>
			: <div className="table-loading" role="status" aria-label={`Loading ${label}`}><span/><span/><span/><span/></div>;
	}

	if (!error) return null;

	return <div className="inline-error" role="alert">
		<AlertCircle aria-hidden="true" size={17}/>
		<span>{error}{rowCount ? ' Showing previous results.' : ''}</span>
		{onRetry && <Button onClick={onRetry} size="sm" type="button" variant="outline">Try again</Button>}
	</div>;
}
