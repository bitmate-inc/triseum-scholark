import { useLocation, useSearchParams } from 'react-router-dom';

import { adminTablePageSizes } from '../components/admin-table-pagination';

type EducationNavigationState = {
	educationBack?: { path: string; state: EducationNavigationState | null };
};

export function useEducationNavigation() {
	const { pathname, search, state } = useLocation();
	const navigation = state as EducationNavigationState | null;
	const params = new URLSearchParams(search);
	params.delete('create');
	params.delete('assign');
	const path = params.size ? `${pathname}?${params}` : pathname;
	return {
		back: navigation?.educationBack,
		fromHere: { educationBack: { path, state: navigation } } satisfies EducationNavigationState,
		ancestorTo(target: string) {
			const targetPathname = target.split('?')[0];
			let ancestor = navigation?.educationBack;
			while (ancestor) {
				if (ancestor.path.split('?')[0] === targetPathname) return ancestor;
				ancestor = ancestor.state?.educationBack;
			}
			return { path: target, state: null };
		},
	};
}

export function sectionGamesPath(sectionId: string, courseId?: string): string {
	const params = new URLSearchParams({ tab: 'games' });
	if (courseId) params.set('courseId', courseId);
	return `/sections/${sectionId}?${params}`;
}

export function useEducationListFilters(prefix = '') {
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const searchKey = `${prefix}q`;
	const statusKey = `${prefix}status`;
	const offsetKey = `${prefix}offset`;
	const sortKey = `${prefix}sort`;
	const limitKey = `${prefix}limit`;

	function update(values: Record<string, string>, replace = false) {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries(values)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		setParams(next, { replace, state });
	}

	const offset = Number(params.get(offsetKey));
	const limit = adminTablePageSizes.find((size) => size === Number(params.get(limitKey))) ?? adminTablePageSizes[0];
	return {
		search: params.get(searchKey) ?? '',
		statusFilter: params.get(statusKey) ?? '',
		sort: params.get(sortKey),
		offset: Number.isSafeInteger(offset) && offset > 0 ? offset : 0,
		limit,
		setLimit: (value: number) => update({ [limitKey]: String(value), [offsetKey]: '' }),
		clearFilters: () => update({ [searchKey]: '', [statusKey]: '', [offsetKey]: '', ...(!prefix && { selectedId: '' }) }),
		setSearch: (value: string) => update({ [searchKey]: value, [offsetKey]: '', ...(!prefix && { selectedId: '' }) }, true),
		setStatusFilter: (value: string) => update({ [statusKey]: value, [offsetKey]: '', ...(!prefix && { selectedId: '' }) }),
		setSort: (value: string) => update({ [sortKey]: value, [offsetKey]: '', ...(!prefix && { selectedId: '' }) }),
		setOffset: (value: number) => update({ [offsetKey]: value ? String(value) : '', ...(!prefix && { selectedId: '' }) }),
	};
}

export function useEducationCreate() {
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	return [params.get('create') === '1', (open: boolean) => {
		const next = new URLSearchParams(params);
		if (open) next.set('create', '1');
		else next.delete('create');
		setParams(next, { replace: true, state });
	}] as const;
}
