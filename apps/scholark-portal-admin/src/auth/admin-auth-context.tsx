import {
	createContext,
	type FormEvent,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from 'react';

import { adminSessionExpiredEvent, apiBaseUrl } from '../lib/admin-api';

export interface AdminUser {
	email: string;
	firstName?: string;
	id: string;
	lastName?: string;
}

type AuthStatus = 'checking' | 'signed-out' | 'forbidden' | 'unavailable' | 'signed-in';

interface AdminAuthContextValue {
	login: (email: string, password: string) => Promise<string | undefined>;
	logout: () => Promise<void>;
	logoutError?: string;
	isLoggingOut: boolean;
	status: AuthStatus;
	user?: AdminUser;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
	const [status, setStatus] = useState<AuthStatus>('checking');
	const [user, setUser] = useState<AdminUser>();
	const requestSequence = useRef(0);
	const [logoutError, setLogoutError] = useState<string>();
	const [isLoggingOut, setLoggingOut] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		const requestId = ++requestSequence.current;
		fetch(`${apiBaseUrl}/admin/session`, { credentials: 'include', signal: controller.signal })
			.then(async (response) => {
				if (requestId !== requestSequence.current) {
					return;
				}
				if (response.status === 401) {
					setStatus('signed-out');
					return;
				}
				if (response.status === 403) {
					setStatus('forbidden');
					return;
				}
				if (!response.ok) {
					throw new Error('Admin session could not be verified.');
				}

				const sessionUser = await response.json() as AdminUser;
				if (controller.signal.aborted || requestId !== requestSequence.current) return;
				setUser(sessionUser);
				setStatus('signed-in');
			})
			.catch((error: unknown) => {
				if (requestId !== requestSequence.current) {
					return;
				}
				if (error instanceof DOMException && error.name === 'AbortError') {
					return;
				}
				setStatus('unavailable');
			});

		return () => controller.abort();
	}, []);

	useEffect(() => {
		function handleSessionExpired(): void {
			if (status !== 'signed-in') {
				return;
			}

			requestSequence.current++;
			setLogoutError(undefined);
			setUser(undefined);
			setStatus('signed-out');
		}

		window.addEventListener(adminSessionExpiredEvent, handleSessionExpired);
		return () => window.removeEventListener(adminSessionExpiredEvent, handleSessionExpired);
	}, [status]);

	async function login(email: string, password: string): Promise<string | undefined> {
		requestSequence.current++;
		setLogoutError(undefined);
		setStatus('checking');
		try {
			const response = await fetch(`${apiBaseUrl}/auth/login`, {
				body: JSON.stringify({ email, password }),
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
				method: 'POST',
			});
			if (!response.ok) {
				setStatus('signed-out');
				return 'Those credentials could not be verified.';
			}

			const sessionResponse = await fetch(`${apiBaseUrl}/admin/session`, { credentials: 'include' });
			if (sessionResponse.status === 403) {
				setStatus('forbidden');
				return 'This account does not have administrator access.';
			}
			if (!sessionResponse.ok) {
				setStatus('signed-out');
				return 'The administrator session could not be started.';
			}

			setUser(await sessionResponse.json() as AdminUser);
			setStatus('signed-in');
			return undefined;
		} catch {
			setStatus('unavailable');
			return 'The ScholArk API could not be reached.';
		}
	}

	async function logout(): Promise<void> {
		if (isLoggingOut) return;
		setLoggingOut(true);
		setLogoutError(undefined);
		const requestId = ++requestSequence.current;
		try {
			const response = await fetch(`${apiBaseUrl}/auth/logout`, { credentials: 'include', method: 'POST' });
			if (!response.ok && response.status !== 401) throw new Error('Sign out failed.');
			if (requestId !== requestSequence.current) return;
			setUser(undefined);
			setStatus('signed-out');
		} catch {
			if (requestId === requestSequence.current) setLogoutError('Could not sign out. Try again.');
		} finally {
			setLoggingOut(false);
		}
	}

	return (
		<AdminAuthContext.Provider value={{ isLoggingOut, login, logout, logoutError, status, user }}>
			{children}
		</AdminAuthContext.Provider>
	);
}

export function useAdminAuth(): AdminAuthContextValue {
	const context = useContext(AdminAuthContext);
	if (!context) {
		throw new Error('useAdminAuth must be used within AdminAuthProvider.');
	}

	return context;
}

export function preventLoginSubmit(event: FormEvent<HTMLFormElement>): void {
	event.preventDefault();
}