import { Button } from '@repo/ui/button';
import {
	BookOpen,
	Building2,
	ChevronLeft,
	CreditCard,
	Gamepad2,
	GraduationCap,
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
import { useState } from 'react';
import {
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
import { AcquisitionCodeDetailPage, AcquisitionCodeListPage } from './features/acquisition-codes/acquisition-code-pages';
import {
	AcquisitionDetailPage,
	AcquisitionReportPage,
	BillingListPage
} from './features/billing/billing-pages';
import { ClassroomGameListingDetailPage, ClassroomGameListingListPage } from './features/classroom-game-listings/classroom-game-listing-pages';
import { ClassroomDetailPage, ClassroomListPage } from './features/classrooms/classroom-pages';
import { CourseDetailPage, CourseListPage } from './features/courses/course-pages';
import { GameListingListPage } from './features/game-listings/game-listing-pages';
import { GameDetailPage, GameListPage } from './features/games/game-pages';
import { InstitutionDetailPage, InstitutionListPage } from './features/institutions/institution-pages';
import { InstructorDetailPage, InstructorListPage } from './features/instructors/instructor-pages';
import { PublisherDetailPage, PublisherListPage } from './features/publishers/publisher-pages';
import { SupportTicketDetailPage, SupportTicketListPage } from './features/support/support-pages';
import { TaxonomyListPage } from './features/taxonomy/taxonomy-pages';
import { UserListPage } from './features/users/user-pages';

const navigation = [
	{
		label: 'Overview',
		items: [{ label: 'Dashboard', path: '/', icon: LayoutDashboard }],
	},
	{
		label: 'Education',
		items: [
			{ label: 'Institutions', path: '/institutions', icon: Building2 },
			{ label: 'Classrooms', path: '/classrooms', icon: GraduationCap },
			{ label: 'Classroom games', path: '/classroom-game-listings', icon: Gamepad2 },
			{ label: 'Courses', path: '/courses', icon: BookOpen },
			{ label: 'Instructors', path: '/instructors', icon: Users },
			{ label: 'Acquisition codes', path: '/acquisition-codes', icon: TicketCheck },
		],
	},
	{
		label: 'Catalog',
		items: [
			{ label: 'Publishers', path: '/publishers', icon: Building2 },
			{ label: 'Games', path: '/games', icon: Gamepad2 },
			{ label: 'Game listings', path: '/game-listings', icon: Tags },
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

const pageDescriptions: Record<string, { eyebrow: string; title: string; detail: string }> = {
	'/': { eyebrow: 'Workspace', title: 'Administration overview', detail: 'Operational tools for the ScholArk portal.' },
	'/institutions': { eyebrow: 'Education', title: 'Institutions', detail: 'Review institution records and their portal status.' },
	'/classrooms': { eyebrow: 'Education', title: 'Classrooms', detail: 'Manage classroom records across institutions.' },
	'/classroom-game-listings': { eyebrow: 'Education', title: 'Classroom games', detail: 'Review game assignments made available to classrooms.' },
	'/courses': { eyebrow: 'Education', title: 'Courses', detail: 'Manage course records and institutional associations.' },
	'/instructors': { eyebrow: 'Education', title: 'Instructors', detail: 'Review instructor accounts and institutional access.' },
	'/acquisition-codes': { eyebrow: 'Education', title: 'Acquisition codes', detail: 'Generate institution-funded access codes and review their redemptions.' },
	'/publishers': { eyebrow: 'Catalog', title: 'Publishers', detail: 'Manage publisher accounts and catalog ownership.' },
	'/games': { eyebrow: 'Catalog', title: 'Games', detail: 'Review games, versions, and publication status.' },
	'/game-listings': { eyebrow: 'Catalog', title: 'Game listings', detail: 'Manage public and classroom game listings.' },
	'/taxonomy': { eyebrow: 'Catalog', title: 'Taxonomy', detail: 'Organize portal discovery categories and terms.' },
	'/users': { eyebrow: 'Platform', title: 'Users', detail: 'Search portal accounts and review account status.' },
	'/billing': { eyebrow: 'Platform', title: 'Billing & acquisitions', detail: 'Review purchases, payment outcomes, and issued game licenses.' },
	'/billing/reports': { eyebrow: 'Platform', title: 'Acquisition reports', detail: 'Review paid sales and institution-funded license activations.' },
	'/support': { eyebrow: 'Platform', title: 'Support inbox', detail: 'Review requester conversations, urgency, and resolution status.' },
};

function AdminPage({ path }: { path: string }) {
	const page = pageDescriptions[path] ?? pageDescriptions['/'];

	return (
		<section className="page-content" aria-labelledby="page-title">
			<div className="page-heading">
				<div>
					<p className="eyebrow">{page.eyebrow}</p>
					<h1 id="page-title">{page.title}</h1>
					<p className="page-description">{page.detail}</p>
				</div>
			</div>
			<div className="table-frame">
				<div className="empty-state">
					<div className="empty-mark"><Building2 size={20}/></div>
					<strong>{page.title} API not connected</strong>
					<p>This section is staged in the admin navigation while its API workflow is being defined.</p>
				</div>
			</div>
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
	const { logout, status, user } = useAdminAuth();
	if (location.pathname === '/login') {
		if (status === 'signed-in') {
			const destination = getLoginReturnPath(location.state);
			return <Navigate replace to={destination}/>;
		}

		return <LoginPage/>;
	}
	if (status === 'checking') {
		return <div className="session-loading">Checking administrator access...</div>;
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
				<Button onClick={logout} size="sm" variant="outline"><LogOut size={15}/> Sign out</Button>
			</div>
		);
	}

	return <AdminShell user={user!}/>;
}

function AdminShell({ user }: { user: AdminUser }) {
	const location = useLocation();
	const [isSidebarOpen, setSidebarOpen] = useState(false);
	const [isCollapsed, setCollapsed] = useState(false);
	const { logout } = useAdminAuth();
	const activePage = pageDescriptions[location.pathname]
		?? (location.pathname.startsWith('/institutions/') ? pageDescriptions['/institutions']
			: location.pathname.startsWith('/classrooms/') ? pageDescriptions['/classrooms']
				: location.pathname.startsWith('/classroom-game-listings/') ? pageDescriptions['/classroom-game-listings']
					: location.pathname.startsWith('/courses/') ? pageDescriptions['/courses']
						: location.pathname.startsWith('/instructors/') ? pageDescriptions['/instructors']
							: location.pathname.startsWith('/acquisition-codes/') ? pageDescriptions['/acquisition-codes']
								: location.pathname.startsWith('/publishers/') ? pageDescriptions['/publishers']
									: location.pathname.startsWith('/games/') ? pageDescriptions['/games']
										: location.pathname.startsWith('/billing/') ? pageDescriptions['/billing']
											: location.pathname.startsWith('/support/') ? pageDescriptions['/support'] : pageDescriptions['/']);
	const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
	const initials = displayName.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');

	return (
		<div className={`admin-app${isCollapsed ? ' is-collapsed' : ''}`}>
			{isSidebarOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}/>}
			<aside className={`sidebar${isSidebarOpen ? ' is-open' : ''}`}>
				<div className="brand-row">
					<div className="brand-mark" aria-hidden="true">S</div>
					<div className="brand-copy"><strong>ScholArk</strong><span>PORTAL ADMIN</span></div>
					<button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={18}/></button>
				</div>
				<nav className="side-nav" aria-label="Admin sections">
					{navigation.map((group) => (
						<div className="nav-group" key={group.label}>
							<p className="nav-group-label">{group.label}</p>
							{group.items.map(({ label, path, icon: Icon }) => (
								<NavLink
									className={({ isActive }) => `nav-link${isActive && (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)) ? ' is-active' : ''}`}
									end={path === '/'}
									key={path}
									to={path}
									onClick={() => setSidebarOpen(false)}
								>
									<Icon size={17} strokeWidth={1.8}/>
									<span>{label}</span>
								</NavLink>
							))}
						</div>
					))}
				</nav>
				<div className="sidebar-bottom">
					<button className="collapse-button" type="button" onClick={() => setCollapsed(!isCollapsed)}>
						<PanelLeftClose size={17}/><span>Collapse sidebar</span><ChevronLeft size={15} className="collapse-chevron"/>
					</button>
					<div className="user-profile">
						<div className="user-avatar">{initials}</div>
						<div className="user-copy"><strong>{displayName}</strong><span>Portal administrator</span></div>
						<button aria-label="Sign out" className="profile-logout" onClick={logout} title="Sign out" type="button"><LogOut size={15}/></button>
					</div>
				</div>
			</aside>
			<main className="main-panel">
				<header className="topbar">
					<div className="topbar-leading">
						<button className="icon-button menu-toggle" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20}/></button>
						<div className="breadcrumbs"><span>ScholArk Admin</span><span className="breadcrumb-divider">/</span><strong>{activePage.title}</strong></div>
					</div>
					<div className="topbar-trailing"><span className="environment-tag"><span/> LIVE PORTAL</span></div>
				</header>
				<Routes>
					<Route element={<InstitutionListPage/>} path="/institutions"/>
					<Route element={<InstitutionDetailPage/>} path="/institutions/:id"/>
					<Route element={<ClassroomListPage/>} path="/classrooms"/>
					<Route element={<ClassroomDetailPage/>} path="/classrooms/:id"/>
					<Route element={<ClassroomGameListingListPage/>} path="/classroom-game-listings"/>
					<Route element={<ClassroomGameListingDetailPage/>} path="/classroom-game-listings/:id"/>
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
					<Route element={<BillingListPage/>} path="/billing"/>
					<Route element={<AcquisitionReportPage/>} path="/billing/reports"/>
					<Route element={<AcquisitionDetailPage/>} path="/billing/acquisitions/:id"/>
					<Route element={<SupportTicketListPage/>} path="/support"/>
					<Route element={<SupportTicketDetailPage/>} path="/support/:id"/>
					{Object.keys(pageDescriptions).filter((path) => !['/institutions', '/classrooms', '/classroom-game-listings', '/courses', '/instructors', '/acquisition-codes', '/publishers', '/games', '/game-listings', '/taxonomy', '/users', '/billing', '/billing/reports', '/support'].includes(path)).map((path) => <Route element={<AdminPage path={path}/>} key={path} path={path}/>) }
					<Route element={<Navigate replace to="/institutions"/>} path="*"/>
				</Routes>
				<footer className="app-footer"><span>ScholArk Portal Administration</span><span>v0.1</span></footer>
			</main>
		</div>
	);
}