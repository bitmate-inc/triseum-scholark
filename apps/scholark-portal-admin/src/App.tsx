import { Button } from '@repo/ui/button';
import {
	ArrowUpRight,
	Building2,
	ChevronLeft,
	CreditCard,
	Gamepad2,
	LayoutDashboard,
	LifeBuoy,
	LogOut,
	Menu,
	PanelLeftClose,
	Settings2,
	Tags,
	TicketCheck,
	Users,
	X,
} from 'lucide-react';
import {
	Component,
	type ComponentType,
	lazy,
	type ReactNode,
	Suspense,
	useEffect,
	useRef,
	useState
} from 'react';
import {
	Link,
	Navigate,
	NavLink,
	Route,
	Routes,
	useLocation
} from 'react-router-dom';

import {
	AdminAuthProvider,
	type AdminUser,
	useAdminAuth
} from './auth/admin-auth-context';
import { LoginPage } from './auth/login-page';
import { getLoginReturnPath } from './auth/login-redirect';
import { AdminQuickFind } from './components/admin-record-search';
import {
	getAdminGameListingList,
	getAdminSupportTicketList,
	getSectionGameListingList
} from './lib/admin-api';
import { educationDirectoryTitles } from './lib/education-navigation';

function lazyPage<T extends Record<K, ComponentType>, K extends keyof T>(
	load: () => Promise<T>,
	name: K,
) {
	return lazy(async () => ({ default: (await load())[name] }));
}

const AcquisitionCodeDetailPage = lazyPage(() => import('./features/acquisition-codes/acquisition-code-pages'), 'AcquisitionCodeDetailPage');
const AcquisitionCodeListPage = lazyPage(() => import('./features/acquisition-codes/acquisition-code-pages'), 'AcquisitionCodeListPage');
const AcquisitionDetailPage = lazyPage(() => import('./features/billing/billing-pages'), 'AcquisitionDetailPage');
const AcquisitionReportPage = lazyPage(() => import('./features/billing/billing-pages'), 'AcquisitionReportPage');
const BillingListPage = lazyPage(() => import('./features/billing/billing-pages'), 'BillingListPage');
const CourseDetailPage = lazyPage(() => import('./features/courses/course-pages'), 'CourseDetailPage');
const CourseListPage = lazyPage(() => import('./features/courses/course-pages'), 'CourseListPage');
const GameListingListPage = lazyPage(() => import('./features/game-listings/game-listing-pages'), 'GameListingListPage');
const GameDetailPage = lazyPage(() => import('./features/games/game-pages'), 'GameDetailPage');
const GameListPage = lazyPage(() => import('./features/games/game-pages'), 'GameListPage');
const InstitutionDetailPage = lazyPage(() => import('./features/institutions/institution-pages'), 'InstitutionDetailPage');
const InstitutionListPage = lazyPage(() => import('./features/institutions/institution-pages'), 'InstitutionListPage');
const InstructorDetailPage = lazyPage(() => import('./features/instructors/instructor-pages'), 'InstructorDetailPage');
const InstructorListPage = lazyPage(() => import('./features/instructors/instructor-pages'), 'InstructorListPage');
const PaymentAttemptDetailPage = lazyPage(() => import('./features/billing/billing-pages'), 'PaymentAttemptDetailPage');
const PublisherDetailPage = lazyPage(() => import('./features/publishers/publisher-pages'), 'PublisherDetailPage');
const PublisherListPage = lazyPage(() => import('./features/publishers/publisher-pages'), 'PublisherListPage');
const SectionGameListingDetailPage = lazyPage(() => import('./features/section-game-listings/section-game-listing-pages'), 'SectionGameListingDetailPage');
const SectionGameListingListPage = lazyPage(() => import('./features/section-game-listings/section-game-listing-pages'), 'SectionGameListingListPage');
const SectionDetailPage = lazyPage(() => import('./features/sections/section-pages'), 'SectionDetailPage');
const SectionDirectoryRedirect = lazyPage(() => import('./features/sections/section-pages'), 'SectionDirectoryRedirect');
const SupportTicketDetailPage = lazyPage(() => import('./features/support/support-pages'), 'SupportTicketDetailPage');
const SupportTicketListPage = lazyPage(() => import('./features/support/support-pages'), 'SupportTicketListPage');
const TaxonomyListPage = lazyPage(() => import('./features/taxonomy/taxonomy-pages'), 'TaxonomyListPage');
const UserDetailPage = lazyPage(() => import('./features/users/user-pages'), 'UserDetailPage');
const UserListPage = lazyPage(() => import('./features/users/user-pages'), 'UserListPage');

const navigation = [
	{
		label: 'Overview',
		items: [{ label: 'Dashboard', path: '/', icon: LayoutDashboard }],
	},
	{
		label: 'Education',
		items: [
			{ label: 'Institutions', path: '/institutions', icon: Building2 },
			{ label: 'Section listings', path: '/section-game-listings', icon: Gamepad2 },
			{ label: 'Instructors', path: '/instructors', icon: Users },
			{ label: 'Acquisition codes', path: '/acquisition-codes', icon: TicketCheck },
		],
	},
	{
		label: 'Catalog',
		items: [
			{ label: 'Publishers', path: '/publishers', icon: Building2 },
			{ label: 'Games', path: '/games', icon: Gamepad2 },
			{ label: 'Public listings', path: '/game-listings', icon: Tags },
			{ label: 'Taxonomy', path: '/taxonomy', icon: Settings2 },
		],
	},
	{
		label: 'Platform',
		items: [
			{ label: 'Users', path: '/users', icon: Users },
			{ label: 'Billing', path: '/billing', icon: CreditCard },
			{ label: 'Support tickets', path: '/support', icon: LifeBuoy },
		],
	},
];

const educationWorkflowPaths = ['/institutions', '/courses', '/sections'];

function isEducationWorkflow(pathname: string) {
	return educationWorkflowPaths.some((path) => pathname === path || pathname.startsWith(path + '/'));
}

const pageDescriptions: Record<string, { title: string; detail: string }> = {
	'/': { title: 'Administration overview', detail: 'Operational tools for the ScholArk portal.' },
	'/institutions': { title: educationDirectoryTitles['/institutions'], detail: 'Review institution records and their portal status.' },
	'/sections': { title: 'Section', detail: 'Manage sections within their institutions.' },
	'/section-game-listings': { title: educationDirectoryTitles['/section-game-listings'], detail: 'Manage games assigned to sections.' },
	'/courses': { title: 'Courses', detail: 'Manage course records and institutional associations.' },
	'/instructors': { title: 'Instructors', detail: 'Review instructor accounts and institutional access.' },
	'/acquisition-codes': { title: 'Acquisition codes', detail: 'Generate institution-funded access codes and review their redemptions.' },
	'/publishers': { title: 'Publishers', detail: 'Manage publisher accounts and catalog ownership.' },
	'/games': { title: 'Games', detail: 'Review games, versions, and publication status.' },
	'/game-listings': { title: 'Public listings', detail: 'Find public game offers and review their availability.' },
	'/taxonomy': { title: 'Taxonomy', detail: 'Organize portal discovery categories and terms.' },
	'/users': { title: 'Users', detail: 'Search portal accounts and review account status.' },
	'/billing': { title: 'Billing & acquisitions', detail: 'Review purchases, payment outcomes, and issued game licenses.' },
	'/billing/reports': { title: 'Acquisition reports', detail: 'Review paid sales and institution-funded license activations.' },
	'/support': { title: 'Support inbox', detail: 'Review requester conversations, urgency, and resolution status.' },
};

function listingQueue(label: string, type: 'public' | 'section', filters: Record<string, string>) {
	const { state, ...options } = filters;
	const directory = type === 'public' ? '/game-listings' : '/section-game-listings';
	return {
		label, path: `${directory}?${new URLSearchParams(filters)}`,
		count: (signal: AbortSignal) => (type === 'public'
			? getAdminGameListingList('public', '', 0, signal, state, 1, options)
			: getSectionGameListingList('', 0, '', '', signal, 1, undefined, state, options)).then(({ totalItemCount }) => totalItemCount),
	};
}

const attentionQueues = [
	{ label: 'Urgent support tickets', path: '/support?queue=urgent', count: (signal: AbortSignal) => getAdminSupportTicketList({ urgency: 'high', queue: 'urgent', limit: 1, offset: 0 }, signal).then(({ total }) => total) },
	listingQueue('Public listing drafts', 'public', { state: 'draft', openWindow: '1' }),
	listingQueue('Expiring public listings', 'public', { state: 'expiring', openWindow: '1' }),
	listingQueue('Draft section games', 'section', { state: 'draft', openWindow: '1' }),
	listingQueue('Section games needing pricing', 'section', { pricing: 'missing', openWindow: '1' }),
	listingQueue('Expiring section games', 'section', { state: 'expiring', openWindow: '1' }),
];

function AdminDashboard() {
	const [counts, setCounts] = useState<Partial<Record<string, number | null>>>({});
	useEffect(() => {
		const controller = new AbortController();
		for (const { count, path } of attentionQueues) {
			void count(controller.signal).catch(() => null).then((value) => {
				if (!controller.signal.aborted) setCounts((current) => ({ ...current, [path]: value }));
			});
		}
		return () => controller.abort();
	}, []);

	return (
		<section className="page-content admin-dashboard" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<h1 id="page-title">Administration overview</h1>
					<p className="page-description">Choose an area to manage ScholArk.</p>
				</div>
			</div>
			<section aria-labelledby="admin-attention-title" className="detail-section">
				<h2 id="admin-attention-title">Needs attention</h2>
				<span className="sr-only" role="status">{Object.keys(counts).length < attentionQueues.length ? 'Loading queue counts…' : 'Queue counts loaded'}</span>
				<ul className="related-record-list">
					{attentionQueues.map(({ label, path }) => {
						const count = counts[path];
						return <li key={path}><Link to={path}>{label}</Link><small className="queue-count">{count === undefined ? '…' : count ?? 'Count unavailable'}</small></li>;
					})}
				</ul>
			</section>
			{navigation.slice(1).map(({ label, items }) => (
				<section className="dashboard-group" key={label} aria-label={label}>
					<h2>{label}</h2>
					<ul className="dashboard-links">
						{items.map(({ path, label, icon: Icon }) => (
							<li key={path}>
								<Link to={path}>
									<div className="dashboard-link-icon"><Icon aria-hidden="true" size={19}/></div>
									<div><strong>{label}</strong><p>{pageDescriptions[path].detail}</p></div>
									<ArrowUpRight aria-hidden="true" size={16}/>
								</Link>
							</li>
						))}
					</ul>
				</section>
			))}
		</section>
	);
}

function PageNotFound() {
	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading"><div><h1 id="page-title">Page not found</h1><p className="page-description">Check the address or return to the dashboard.</p></div></div>
			<Link className="back-link" to="/">Back to dashboard</Link>
		</section>
	);
}

export default function App() {
	return (
		<AdminAuthProvider>
			<AdminRouter/>
		</AdminAuthProvider>
	);
}

function AdminRouter() {
	const location = useLocation();
	const { isLoggingOut, logout, logoutError, status, user } = useAdminAuth();
	if (location.pathname === '/login') {
		if (status === 'signed-in') {
			const destination = getLoginReturnPath(location.state);
			return <Navigate replace to={destination}/>;
		}

		return <LoginPage/>;
	}
	if (status === 'checking') {
		return <div className="session-loading" role="status">Checking administrator access...</div>;
	}
	if (status === 'signed-out' || status === 'unavailable') {
		return <Navigate replace state={{ from: location }} to="/login"/>;
	}
	if (status === 'forbidden') {
		return (
			<div className="access-denied">
				<div className="empty-mark"><Building2 size={20}/></div>
				<p className="eyebrow">ACCESS RESTRICTED</p>
				<h1>Administrator access required</h1>
				<p>This ScholArk account is not provisioned for portal administration.</p>
				<Button disabled={isLoggingOut} onClick={logout} size="sm" variant="outline"><LogOut size={15}/> Sign out</Button>
				{logoutError && <p role="alert">{logoutError}</p>}
			</div>
		);
	}

	return <AdminShell user={user!}/>;
}

function SidebarContent({
	user,
	onNavigate,
	onClose,
	collapsed,
	onToggleCollapse,
}: {
	user: AdminUser;
	onNavigate?: () => void;
	onClose?: () => void;
	collapsed?: boolean;
	onToggleCollapse?: () => void;
}) {
	const { isLoggingOut, logout } = useAdminAuth();
	const { pathname } = useLocation();
	const inEducationWorkflow = isEducationWorkflow(pathname);
	const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
	const initials = displayName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
	const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

	return (
		<>
			<div className="brand-row">
				<div className="brand-mark" aria-hidden="true">S</div>
				<div className="brand-copy"><strong>ScholArk</strong><span>Portal admin</span></div>
				{onClose && <button className="icon-button mobile-close" aria-label="Close navigation" onClick={onClose} type="button"><X aria-hidden="true" size={18}/></button>}
			</div>
			<nav className="side-nav" aria-label="Admin sections">
				{navigation.map((group) => (
					<div className="nav-group" key={group.label}>
						<p className="nav-group-label">{group.label}</p>
						{group.items.map(({ label, path, icon: Icon }) => (
							<NavLink
								aria-label={label}
								className={({ isActive }) => `nav-link${isActive || (path === '/institutions' && inEducationWorkflow) ? ' is-active' : ''}`}
								end={path === '/'}
								key={path}
								onClick={onNavigate}
								title={collapsed ? label : undefined}
								to={path}
							>
								<Icon aria-hidden="true" size={17} strokeWidth={1.8}/>
								<span>{label}</span>
							</NavLink>
						))}
					</div>
				))}
			</nav>
			<div className="sidebar-bottom">
				{onToggleCollapse && <button aria-label={collapseLabel} className="collapse-button" title={collapseLabel} type="button" onClick={onToggleCollapse}>
					<PanelLeftClose aria-hidden="true" size={17}/><span>{collapseLabel}</span><ChevronLeft aria-hidden="true" size={15} className="collapse-chevron"/>
				</button>}
				<div className="user-profile">
					<div className="user-avatar" aria-hidden="true">{initials}</div>
					<div className="user-copy"><strong title={displayName}>{displayName}</strong><span>Portal administrator</span></div>
					<button aria-label="Sign out" className="profile-logout" disabled={isLoggingOut} onClick={logout} title="Sign out" type="button"><LogOut aria-hidden="true" size={15}/></button>
				</div>
			</div>
		</>
	);
}

class AdminPageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {

	state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	render() {
		if (!this.state.failed) return this.props.children;
		return (
			<section className="page-content" aria-labelledby="page-title">
				<div className="page-heading"><div><h1 id="page-title">Page could not be loaded</h1><p className="page-description">Reload this page to try again.</p></div></div>
				<Button onClick={() => window.location.reload()} type="button">Reload page</Button>
			</section>
		);
	}

}

const sidebarPreferenceKey = 'scholark-admin-sidebar-collapsed';

function AdminShell({ user }: { user: AdminUser }) {
	const { pathname, search, hash } = useLocation();
	const [isCollapsed, setCollapsed] = useState(() => {
		try {
			return localStorage.getItem(sidebarPreferenceKey) === 'true';
		} catch {
			return false;
		}
	});
	const [isNavigationOpen, setNavigationOpen] = useState(false);
	const { logoutError } = useAdminAuth();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const contentRef = useRef<HTMLElement>(null);
	const previousPath = useRef(pathname);
	const returnRows = useRef(new Map<string, { href: string; top: number }>());
	const normalizedPath = pathname.replace(/\/+$/, '') || '/';
	const rootPath = `/${normalizedPath.split('/')[1] ?? ''}`;
	const activePage = pageDescriptions[normalizedPath] ?? pageDescriptions[rootPath];
	const activeTitle = activePage?.title ?? 'Page not found';
	const navPath = isEducationWorkflow(pathname) ? '/institutions' : rootPath;
	const activeSection = rootPath === '/' ? undefined : navigation.find(({ items }) => items.some(({ path }) => path === navPath));

	useEffect(() => {
		document.title = `${activeTitle} | ScholArk Admin`;
	}, [activeTitle]);

	useEffect(() => {
		if (previousPath.current === pathname) return;
		previousPath.current = pathname;
		dialogRef.current?.close();
		contentRef.current?.focus({ preventScroll: true });
		if (hash) return;
		const key = pathname + search;
		const saved = returnRows.current.get(key);
		const main = contentRef.current;
		window.scrollTo(0, 0);
		if (!saved || !main) return;
		returnRows.current.delete(key);
		function restore() {
			const link = Array.from(main!.querySelectorAll<HTMLAnchorElement>('a[href]')).find((item) => item.href === saved!.href);
			const target = link?.closest('details')?.querySelector('summary') ?? link;
			if (!target?.offsetHeight) return false;
			window.scrollBy(0, target.getBoundingClientRect().top - saved!.top);
			target.focus({ preventScroll: true });
			return true;
		}
		if (restore()) return;
		const observer = new MutationObserver(() => {
			if (restore() || main.querySelector('.empty-state, .inline-error')) observer.disconnect();
		});
		observer.observe(main, { childList: true, subtree: true });
		const timeout = window.setTimeout(() => observer.disconnect(), 10000);
		return () => {
			window.clearTimeout(timeout);
			observer.disconnect();
		};
	}, [hash, pathname, search]);

	useEffect(() => {
		const desktop = window.matchMedia('(min-width: 1025px)');
		function closeOnDesktop(event: MediaQueryListEvent) {
			if (event.matches) dialogRef.current?.close();
		}
		desktop.addEventListener('change', closeOnDesktop);
		return () => desktop.removeEventListener('change', closeOnDesktop);
	}, []);

	function toggleCollapse() {
		const collapsed = !isCollapsed;
		setCollapsed(collapsed);
		try {
			localStorage.setItem(sidebarPreferenceKey, String(collapsed));
		} catch {
			// The current mount still supports collapsing when storage is unavailable.
		}
	}

	function closeNavigation() {
		dialogRef.current?.close();
	}

	return (
		<div className={`admin-app${isCollapsed ? ' is-collapsed' : ''}`}>
			<a className="skip-link" href="#main-content" onClick={(event) => {
				event.preventDefault();
				contentRef.current?.focus();
				contentRef.current?.scrollIntoView();
			}}>Skip to content</a>
			<aside className="sidebar desktop-sidebar">
				<SidebarContent collapsed={isCollapsed} onToggleCollapse={toggleCollapse} user={user}/>
			</aside>
			<dialog aria-label="Admin navigation" className="mobile-navigation" id="admin-navigation" onClick={(event) => {
				if (event.target === event.currentTarget) closeNavigation();
			}} onClose={() => setNavigationOpen(false)} ref={dialogRef}>
				<div className="mobile-navigation-panel">
					<SidebarContent onClose={closeNavigation} onNavigate={closeNavigation} user={user}/>
					{logoutError && isNavigationOpen && <p className="session-error" role="alert">{logoutError}</p>}
				</div>
			</dialog>
			<div className="main-panel">
				<header className="topbar">
					<div className="topbar-leading">
						<button aria-controls="admin-navigation" aria-expanded={isNavigationOpen} aria-label="Open navigation" className="icon-button menu-toggle" onClick={() => {
							dialogRef.current?.showModal();
							setNavigationOpen(true);
						}} type="button"><Menu aria-hidden="true" size={20}/></button>
						<nav aria-label="Breadcrumb" className="breadcrumbs">
							{rootPath !== '/' && <><Link to="/">Dashboard</Link><span aria-hidden="true" className="breadcrumb-divider">/</span></>}
							{activeSection && <><span className="breadcrumb-group">{activeSection.label}</span><span aria-hidden="true" className="breadcrumb-divider breadcrumb-group">/</span></>}
							<strong aria-current="page">{activeTitle}</strong>
						</nav>
					</div>
					<AdminQuickFind/>
				</header>
				<main className="main-content" id="main-content" ref={contentRef} tabIndex={-1} onClickCapture={(event) => {
					if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
					const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.table-frame a[href], .game-availability-rows a[href]') : null;
					if (!link || link.target || link.origin !== location.origin || link.pathname === pathname) return;
					const trigger = link.closest('details')?.querySelector('summary') ?? link;
					returnRows.current.set(pathname + search, { href: link.href, top: trigger.getBoundingClientRect().top });
				}}>
					{logoutError && !isNavigationOpen && <p className="session-error" role="alert">{logoutError}</p>}
					<AdminPageErrorBoundary key={pathname}>
						<Suspense fallback={<div className="detail-loading route-loading" role="status">Loading {activeTitle.toLowerCase()}…</div>}>
							<Routes>
								<Route element={<InstitutionListPage/>} path="/institutions"/>
								<Route element={<InstitutionDetailPage/>} path="/institutions/:id"/>
								<Route element={<SectionDirectoryRedirect/>} path="/sections"/>
								<Route element={<SectionDetailPage/>} path="/sections/:id"/>
								<Route element={<SectionGameListingListPage/>} path="/section-game-listings"/>
								<Route element={<SectionGameListingDetailPage/>} path="/section-game-listings/:id"/>
								<Route element={<CourseListPage/>} path="/courses"/>
								<Route element={<CourseDetailPage/>} path="/courses/:id"/>
								<Route element={<InstructorListPage/>} path="/instructors"/>
								<Route element={<AcquisitionCodeListPage/>} path="/acquisition-codes"/>
								<Route element={<AcquisitionCodeDetailPage/>} path="/acquisition-codes/:id"/>
								<Route element={<InstructorDetailPage/>} path="/instructors/:id"/>
								<Route element={<PublisherListPage/>} path="/publishers"/>
								<Route element={<PublisherDetailPage/>} path="/publishers/:id"/>
								<Route element={<GameListPage/>} path="/games"/>
								<Route element={<GameDetailPage/>} path="/games/:id"/>
								<Route element={<GameListingListPage/>} path="/game-listings"/>
								<Route element={<TaxonomyListPage/>} path="/taxonomy"/>
								<Route element={<UserListPage/>} path="/users"/>
								<Route element={<UserDetailPage/>} path="/users/:id"/>
								<Route element={<BillingListPage/>} path="/billing"/>
								<Route element={<AcquisitionReportPage/>} path="/billing/reports"/>
								<Route element={<AcquisitionDetailPage/>} path="/billing/acquisitions/:id"/>
								<Route element={<PaymentAttemptDetailPage/>} path="/billing/payment-attempts/:id"/>
								<Route element={<SupportTicketListPage/>} path="/support"/>
								<Route element={<SupportTicketDetailPage/>} path="/support/:id"/>
								<Route element={<AdminDashboard/>} path="/"/>
								<Route element={<PageNotFound/>} path="*"/>
							</Routes>
						</Suspense>
					</AdminPageErrorBoundary>
				</main>
			</div>
		</div>
	);
}
