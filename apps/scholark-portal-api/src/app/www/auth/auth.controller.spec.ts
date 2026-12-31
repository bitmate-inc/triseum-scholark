import { NotFoundException } from '@nestjs/common';
import type { Request } from 'express';

import type { ConfirmEmailAddressCommand } from '../../core/feature/account/command/auth/confirm.email.address.command';
import type { GetUserRolesQuery } from '../../core/feature/account/query/get.user.roles.query';
import type { User } from '../../core/feature/user/model/user.entity';
import type { GetUserQuery } from '../../core/feature/user/query/get.user.query';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { AuthController } from './auth.controller';

describe('AuthController session responses', () => {
	const user = { email: 'user@example.com', firstName: 'Test', id: 'user-1', lastName: 'User' } as User;
	const session = { user: { id: user.id } } as AuthSessionData;
	const getUser = jest.fn();
	const getRoles = jest.fn();
	const confirmEmailAddress = jest.fn();
	const controller = new AuthController(
		{ execute: confirmEmailAddress } as unknown as ConfirmEmailAddressCommand,
		{} as never, {} as never, {} as never, {} as never, {} as never, {} as never,
		{ execute: getUser } as unknown as GetUserQuery,
		{ execute: getRoles } as unknown as GetUserRolesQuery,
	);

	beforeEach(() => {
		getUser.mockResolvedValue({ user });
		getRoles.mockResolvedValue(['student', 'instructor', 'publisher_member']);
		confirmEmailAddress.mockResolvedValue({ user });
	});

	it('returns the same identity and roles on login and session', async () => {
		const logIn = jest.fn((_session, callback: (error?: unknown) => void) => callback());
		const login = await controller.login({ email: user.email, password: 'password' }, session, { logIn } as unknown as Request);
		const currentSession = await controller.getSession(session);

		expect(logIn).toHaveBeenCalledWith(session, expect.any(Function));
		expect(login).toEqual({ email: user.email, firstName: 'Test', id: user.id, lastName: 'User', roles: ['student', 'instructor', 'publisher_member'] });
		expect(currentSession).toEqual(login);
		expect(getRoles).toHaveBeenCalledWith(user.id);
	});

	it('creates an authenticated session after email confirmation', async () => {
		const logIn = jest.fn((_session: unknown, callback: (error?: unknown) => void) => callback());
		const confirmation = await controller.confirmEmail({ token: 'confirmation-token' }, { logIn } as unknown as Request);
		const loggedInSession = logIn.mock.calls[0]?.[0] as AuthSessionData;

		expect(loggedInSession.user.id).toBe(user.id);
		expect(confirmation).toEqual({ email: user.email, firstName: 'Test', id: user.id, lastName: 'User', roles: ['student', 'instructor', 'publisher_member'] });
		expect(await controller.getSession(loggedInSession)).toEqual(confirmation);
	});

	it('does not resolve roles without a session', async () => {
		getRoles.mockClear();
		expect(await controller.getSession()).toBeNull();
		expect(getRoles).not.toHaveBeenCalled();
	});

	it('rejects sessions whose user no longer exists', async () => {
		getUser.mockResolvedValue({});
		await expect(controller.getSession(session)).rejects.toBeInstanceOf(NotFoundException);
	});
});