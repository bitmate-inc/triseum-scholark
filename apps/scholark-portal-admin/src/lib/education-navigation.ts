import {
	useLocation,
	useNavigate,
	useSearchParams
} from 'react-router-dom';

import { adminTablePageSizes } from '../components/admin-table-pagination';

export const educationDirectoryTitles = {
	'/institutions': 'Institutions',
	'/sections': 'Sections',
	'/section-game-listings': 'Game listings',
};

export function isEducationDirectoryPath(path: string): boolean {
	return Object.hasOwn(educationDirectoryTitles, path.split('?')[0]);
}

type EducationNavigationState = {
	educationBack?: { path: string; state: EducationNavigationState | null };
};

function educationReturnPath(pathname: string, search: string): string {
	const params = new URLSearchParams(search);
	params.delete('create');
	params.delete('assign');
	return params.size ? `${pathname}?${params}` : pathname;
}

export function useEducationNavigation() {
	const { pathname, search, state } = useLocation();
	const navigation = state as EducationNavigationState | null;
	const path = educationReturnPath(pathname, search);
	return {
		back: navigation?.educationBack,
		fromHere: { educationBack: { path, state: navigation } } satisfies EducationNavigationState,
		currentReturnState() {
			const currentPath = window.location.pathname === pathname ? educationReturnPath(pathname, window.location.search) : path;
			return { educationBack: { path: currentPath, state: navigation } } satisfies EducationNavigationState;
		},
		ancestorTo(target: string, fallbackState: EducationNavigationState | null = null) {
			const targetPathname = target.split('?')[0];
			let ancestor = navigation?.educationBack;
			while (ancestor) {
				if (ancestor.path.split('?')[0] === targetPathname) return ancestor;
				ancestor = ancestor.state?.educationBack;
			}
			return { path: target, state: fallbackState };
		},
	};
}

export function institutionGameListingsPath(institutionId: string): string {
	return `/institutions/${institutionId}?tab=section-games`;
}

export function sectionGamesPath(sectionId: string, courseId?: string, assign = false): string {
	const params = new URLSearchParams({ tab: 'games' });
	if (courseId) params.set('courseId', courseId);
	if (assign) params.set('assign', '1');
	return `/sections/${sectionId}?${params}`;
}

export function useEducationListFilters(prefix = '') {
	const [params] = useSearchParams();
	const { state, hash } = useLocation();
	const navigate = useNavigate();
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
		navigate({ search: next.toString(), hash }, { replace, state });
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
