import { RequestMethod } from '@nestjs/common';
import { HEADERS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';

import { CreateGameLaunchTicketCommand } from '../../core/feature/game/command/create.game.launch.ticket.command';
import { UserController } from './user.controller';
import { UserPaymentAttemptListQueryDto } from './user.dto';

describe(UserController.name, () => {
	it('authorizes launch through a non-cacheable POST route', () => {
		const method = Object.getOwnPropertyDescriptor(UserController.prototype, 'launchGame')!.value!;

		expect(Reflect.getMetadata(METHOD_METADATA, method)).toBe(RequestMethod.POST);
		expect(Reflect.getMetadata(HEADERS_METADATA, method)).toContainEqual({ name: 'Cache-Control', value: 'no-store' });
	});

	it('returns the issued ticket validity to the caller', async () => {
		const launchCommand = {
			execute: jest.fn().mockResolvedValue({
				launchMode: 'proxy',
				launchTicket: 'signed-launch-ticket',
				launchUrl: 'https://games.example.test/api/v1/game/launch/exchange',
				license: { gameVersion: { id: 'version-id' }, id: 'license-id' },
				validForSeconds: 75,
			}),
		};
		const controller = new UserController(
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			launchCommand as unknown as CreateGameLaunchTicketCommand,
			{} as never,
		);

		await expect(controller.launchGame({ user: { id: 'user-id' } } as never, 'license-id')).resolves.toEqual({
			gameVersionId: 'version-id',
			launchMode: 'proxy',
			launchTicket: 'signed-launch-ticket',
			launchUrl: 'https://games.example.test/api/v1/game/launch/exchange',
			licenseId: 'license-id',
			validForSeconds: 75,
		});
	});

	it('lists payment attempts for only the authenticated user', async () => {
		const paymentAttemptQuery = { execute: jest.fn().mockResolvedValue({ attemptList: [] }) };
		const controller = new UserController(
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			paymentAttemptQuery as never,
			{} as never,
			{} as never,
			{} as never,
		);

		await expect(controller.getPaymentAttempts({ user: { id: 'user-id' } } as never, new UserPaymentAttemptListQueryDto()))
			.resolves.toEqual({ itemList: [] });
		expect(paymentAttemptQuery.execute).toHaveBeenCalledWith('user-id', false, undefined, undefined);
		await controller.getPaymentAttempts({ user: { id: 'user-id' } } as never, Object.assign(new UserPaymentAttemptListQueryDto(), { scope: 'section', limit: 10, offset: 20 }));
		expect(paymentAttemptQuery.execute).toHaveBeenLastCalledWith('user-id', true, { limit: 10, offset: 20 }, undefined);
	});

	it('revalidates using the authenticated user identity', async () => {
		const result = { checkoutUrl: 'https://checkout.stripe.test/session', status: 'pending' };
		const revalidateCommand = { execute: jest.fn().mockResolvedValue(result) };
		const controller = new UserController(
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			{} as never,
			revalidateCommand as never,
			{} as never,
			{} as never,
		);

		await expect(controller.revalidatePaymentAttempt(
			{ user: { id: 'user-id' } } as never,
			'00000000-0000-4000-8000-000000000005',
		)).resolves.toEqual(result);
		expect(revalidateCommand.execute).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000005', 'user-id');
	});
});