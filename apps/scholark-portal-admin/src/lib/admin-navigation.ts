import { useLocation, useSearchParams } from 'react-router-dom';

type AdminNavigationState = {
	adminBack?: { path: string; state: AdminNavigationState | null };
};

export function useAdminNavigation() {
	const { pathname, search, state } = useLocation();
	const navigation = state as AdminNavigationState | null;
	return {
		back: navigation?.adminBack,
		fromHere: { adminBack: { path: pathname + search, state: navigation } } satisfies AdminNavigationState,
	};
}

export function useAdminFilters() {
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const offset = Number(params.get('offset'));

	function update(values: Record<string, string>, replace = false) {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries(values)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		setParams(next, { replace, state });
	}

	return { params, update, offset: Number.isSafeInteger(offset) && offset > 0 ? offset : 0 };
}
