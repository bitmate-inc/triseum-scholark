import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

export function FragmentLink({ targetId, children }: { targetId: string; children: ReactNode }) {
	const { state, search } = useLocation();

	return <Link onClick={(event) => {
		if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const target = document.getElementById(targetId);
		target?.focus({ preventScroll: true });
		target?.scrollIntoView({ block: 'center' });
	}} state={state} to={{ search, hash: `#${targetId}` }}>{children}</Link>;
}
