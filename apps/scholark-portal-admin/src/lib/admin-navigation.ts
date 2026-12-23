import {
	useLocation,
	useNavigate,
	useSearchParams
} from 'react-router-dom';

type AdminNavigationState = {
	adminBack?: { path: string; state: AdminNavigationState | null };
};

export function useAdminNavigation() {
	const { pathname, search, hash, state } = useLocation();
	const navigation = state as AdminNavigationState | null;
	return {
		back: navigation?.adminBack,
		fromHere: { adminBack: { path: pathname + search + hash, state: navigation } } satisfies AdminNavigationState,
	};
}

const directoryNames: Record<string, string> = {
	'/': 'dashboard',
	'/institutions': 'institutions',
	'/courses': 'courses',
	'/sections': 'sections',
	'/section-game-listings': 'game listings',
	'/games': 'games',
	'/game-listings': 'public listings',
	'/publishers': 'publishers',
	'/instructors': 'instructors',
	'/taxonomy': 'taxonomy',
	'/users': 'users',
	'/billing': 'billing',
	'/billing/reports': 'acquisition reports',
	'/support': 'support inbox',
	'/acquisition-codes': 'acquisition codes',
};

export function adminReturnLabel(path: string | undefined, fallback: string): string {
	if (!path) return fallback;
	const pathname = path.split(/[?#]/)[0];
	if (directoryNames[pathname]) return `Back to ${directoryNames[pathname]}`;
	if (pathname.startsWith('/institutions/')) return 'Back to institution';
	if (pathname.startsWith('/courses/')) return 'Back to course';
	if (pathname.startsWith('/sections/')) return 'Back to section';
	if (pathname.startsWith('/section-game-listings/')) return 'Back to game listing';
	if (pathname.startsWith('/games/')) return path.includes('tab=availability') ? 'Back to availability' : 'Back to game';
	if (pathname.startsWith('/publishers/')) return 'Back to publisher';
	if (pathname.startsWith('/users/')) return 'Back to user';
	if (pathname.startsWith('/billing/payment-attempts/')) return 'Back to payment';
	if (pathname.startsWith('/billing/acquisitions/')) return 'Back to acquisition';
	if (pathname.startsWith('/support/')) return 'Back to support ticket';
	return 'Back to previous view';
}

export function useAdminFilters() {
	const [params] = useSearchParams();
	const { state, hash } = useLocation();
	const navigate = useNavigate();
	const offset = Number(params.get('offset'));

	function update(values: Record<string, string>, replace = false) {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries(values)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		navigate({ search: next.toString(), hash }, { replace, state });
	}

	return { params, update, offset: Number.isSafeInteger(offset) && offset > 0 ? offset : 0 };
}
