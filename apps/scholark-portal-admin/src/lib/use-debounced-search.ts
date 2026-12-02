import { useEffect, useState } from 'react';

export function useDebouncedSearch(value: string): string {
	const query = value.trim();
	const [settledQuery, setSettledQuery] = useState(query);

	useEffect(() => {
		if (query === settledQuery) return;
		const timeout = window.setTimeout(() => setSettledQuery(query), 250);
		return () => window.clearTimeout(timeout);
	}, [query, settledQuery]);

	return settledQuery;
}
