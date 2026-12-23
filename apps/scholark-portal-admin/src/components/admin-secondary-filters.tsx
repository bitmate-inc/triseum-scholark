import { Button } from '@repo/ui/button';
import { SlidersHorizontal } from 'lucide-react';
import {
	type ReactNode,
	useId,
	useState
} from 'react';

export function AdminSecondaryFilters({ count, children }: { count: number; children: ReactNode }) {
	const [expanded, setExpanded] = useState(false);
	const id = useId();
	return <div className="admin-secondary-filters" data-expanded={expanded}>
		<Button aria-controls={id} aria-expanded={expanded} className="admin-filter-toggle"
			onClick={() => setExpanded(!expanded)} size="sm" type="button" variant="outline">
			<SlidersHorizontal aria-hidden="true" size={15}/> Filters{count ? ` (${count})` : ''}
		</Button>
		<div className="admin-secondary-filter-fields" id={id}>{children}</div>
	</div>;
}
