type Change = [field: string, previous: string | null | undefined, next: string | null | undefined];

export function AdminReviewChanges({ fields }: { fields: Change[] }) {
	const changes = fields.filter(([, previous, next]) => (previous || '') !== (next || ''));
	if (!changes.length) return null;
	return <section className="admin-changes" aria-label="Changed values">
		<h3>Changed values</h3>
		{changes.map(([field, previous, next]) => <div key={field}>
			<strong>{field}</strong>
			<span><span className="sr-only">Previous value </span>{previous || 'None'}</span>
			<span aria-hidden="true">→</span>
			<b><span className="sr-only">New value </span>{next || 'None'}</b>
		</div>)}
	</section>;
}
