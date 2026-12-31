import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { RedisClientType } from '@redis/client';

import { GameLicenseRepository } from '../../core/feature/game/repository/game.license.repository';
import { GameLaunchSessionService } from './game-launch-session.service';

const userId = '00000000-0000-4000-8000-000000000001';
const licenseId = '00000000-0000-4000-8000-000000000002';
const gameVersionId = '00000000-0000-4000-8000-000000000004';

function createService(consumeResult: string | null = 'OK', enabled = true) {
	const license = {
		endAt: new Date(Date.now() + 30 * 60 * 1000),
		gameVersion: {
			id: gameVersionId,
			eulaRevision: undefined as { id: string } | undefined,
			isPublished: () => true,
			runUrl: 'https://games.example.test/build/',
		},
		id: licenseId,
		isActive: () => true,
	};
	const versionRepository = { findRuntimeRevision: jest.fn() };
	const repository = { findOwnedById: jest.fn().mockResolvedValue(license) };
	const jwtService = {
		signAsync: jest.fn().mockResolvedValue('game-session-token'),
		verifyAsync: jest.fn().mockResolvedValue({
			exp: Math.floor(Date.now() / 1000) + 45,
			gameVersionId,
			jti: 'ticket-id',
			licenseId,
			purpose: 'game_launch',
			sub: userId,
		}),
	};
	const redisClient = { set: jest.fn().mockResolvedValue(consumeResult) };
	const documents = { requiredAgreement: jest.fn().mockResolvedValue(undefined) };
	const service = new GameLaunchSessionService(
		jwtService as never,
		repository as unknown as GameLicenseRepository,
		{
			allowHttpUpstream: false,
			enabled,
			cookieName: 'scholark_game',
			sessionTtlSeconds: 3600,
		} as never,
		{ jwt: { secret: 'test-launch-secret' } } as never,
		redisClient as unknown as RedisClientType,
		documents as never,
		versionRepository as never,
	);

	return { documents, jwtService, license, redisClient, repository, service, versionRepository };
}

describe(GameLaunchSessionService.name, () => {
	it('disables ticket exchange and game sessions while proxy mode is off', async () => {
		const { jwtService, service } = createService('OK', false);

		await expect(service.exchangeLaunchTicket('old-ticket')).rejects.toThrow(NotFoundException);
		await expect(service.authorizeGameSession('scholark_game=session')).rejects.toThrow(NotFoundException);
		expect(jwtService.verifyAsync).not.toHaveBeenCalled();
	});

	it('checks acceptance again when a previously issued launch ticket is exchanged', async () => {
		const { documents, license, redisClient, service } = createService();
		license.gameVersion.eulaRevision = { id: 'replacement-revision' };
		documents.requiredAgreement.mockResolvedValueOnce(license.gameVersion.eulaRevision);

		await expect(service.exchangeLaunchTicket('signed-launch-ticket')).rejects.toThrow(UnauthorizedException);
		expect(documents.requiredAgreement).toHaveBeenCalledWith(userId, gameVersionId);
		expect(redisClient.set).not.toHaveBeenCalled();
	});

	it('atomically consumes a valid ticket and issues a license-bounded game session', async () => {
		const { jwtService, license, redisClient, repository, service } = createService();

		const result = await service.exchangeLaunchTicket('signed-launch-ticket');

		expect(result.license).toBe(license);
		expect(result.sessionToken).toBe('game-session-token');
		expect(result.sessionTtlSeconds).toBeLessThanOrEqual(1800);
		expect(repository.findOwnedById).toHaveBeenCalledWith(userId, licenseId);
		expect(redisClient.set).toHaveBeenCalledWith(
			'scholark:game:launch-ticket:ticket-id',
			'consumed',
			expect.objectContaining({ condition: 'NX' }),
		);
		expect(jwtService.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({ purpose: 'game_session', sub: userId, licenseId, gameVersionId }),
			expect.objectContaining({ audience: 'scholark-game-api', issuer: 'scholark-portal-api' }),
		);
	});

	it('rejects a replayed ticket', async () => {
		const { service, redisClient } = createService(null);

		await expect(service.exchangeLaunchTicket('signed-launch-ticket')).rejects.toBeInstanceOf(UnauthorizedException);
		expect(redisClient.set).toHaveBeenCalledTimes(1);
	});

	it('rejects a ticket for a different Game Version before consuming it', async () => {
		const { jwtService, redisClient, service } = createService();
		(jwtService.verifyAsync as jest.Mock).mockResolvedValueOnce({
			exp: Math.floor(Date.now() / 1000) + 45,
			gameVersionId: '00000000-0000-4000-8000-000000000005',
			jti: 'ticket-id',
			licenseId,
			purpose: 'game_launch',
			sub: userId,
		});

		await expect(service.exchangeLaunchTicket('signed-launch-ticket')).rejects.toBeInstanceOf(UnauthorizedException);
		expect(redisClient.set).not.toHaveBeenCalled();
	});

	it('uses the launch revision for a running session after a runtime edit', async () => {
		const { jwtService, license, service, versionRepository } = createService();
		versionRepository.findRuntimeRevision.mockResolvedValue({ revision: 0, runUrl: 'https://games.example.test/build/' });
		Object.assign(license.gameVersion, {
			editRevision: 1,
			runUrl: 'https://games.example.test/new/',
		});
		jwtService.verifyAsync.mockResolvedValueOnce({
			exp: Math.floor(Date.now() / 1000) + 60,
			gameVersionId, jti: 'signed-session', licenseId, sub: userId,
			purpose: 'game_session', runtimeRevision: 0,
		} as never);

		const running = await service.authorizeGameSession('scholark_game=session');
		expect(versionRepository.findRuntimeRevision).toHaveBeenCalledWith(gameVersionId, 0);
		expect(running.gameVersion.runUrl).toBe('https://games.example.test/build/');
		expect(license.gameVersion.runUrl).toBe('https://games.example.test/new/');
	});

	it('uses the licensed Game Version runUrl without a deployment-wide origin list', () => {
		const { license, service } = createService();
		license.gameVersion.runUrl = 'https://publisher-cdn.example.test/build/';

		expect(service.getLicensedUpstream(license as never).toString()).toBe('https://publisher-cdn.example.test/build/');
	});
});