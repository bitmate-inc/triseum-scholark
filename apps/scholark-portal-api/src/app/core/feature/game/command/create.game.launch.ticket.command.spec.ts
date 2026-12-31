import { Validator } from '../../../infrastructure/validation/validator/validator';
import { GameLicenseRepository } from '../repository/game.license.repository';
import { CreateGameLaunchTicketCommand, CreateGameLaunchTicketCommandData } from './create.game.launch.ticket.command';

const userId = '00000000-0000-4000-8000-000000000001';
const licenseId = '00000000-0000-4000-8000-000000000002';
const currentTime = new Date('2026-09-27T12:00:00.000Z');

function createCommand(ticketTtlSeconds: number, licenseTtlSeconds: number, proxyEnabled = true) {
	const license = {
		endAt: new Date(currentTime.getTime() + licenseTtlSeconds * 1000),
		gameVersion: {
			id: '00000000-0000-4000-8000-000000000003',
			supportedUntil: undefined as string | undefined,
			runUrl: 'https://games.example.test/build/',
			eulaRevision: undefined as { id: string } | undefined,
			isPublished: () => true,
		},
		id: licenseId,
		isActive: () => true,
	};
	const repository = { findOwnedById: jest.fn().mockResolvedValue(license) };
	const jwtService = { signAsync: jest.fn().mockResolvedValue('signed-launch-ticket') };
	const documents = { requiredAgreement: jest.fn().mockResolvedValue(undefined) };
	const command = new CreateGameLaunchTicketCommand(
		repository as unknown as GameLicenseRepository,
		jwtService as never,
		new Validator(),
		{ enabled: proxyEnabled, publicOrigin: proxyEnabled ? 'https://games.example.test' : undefined, ticketTtlSeconds } as never,
		documents as never,
	);

	return { command, jwtService, license, repository, documents };
}

describe(CreateGameLaunchTicketCommand.name, () => {
	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(currentTime);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it.each(['http://games.example.test/build/', 'https://games.example.test/build/'])(
		'launches directly at %s without sending a proxy ticket',
		async (runUrl) => {
			const { command, jwtService, license } = createCommand(90, 3600, false);
			license.gameVersion.runUrl = runUrl;

			const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

			expect(result.launchMode).toBe('direct');
			expect(result.launchUrl).toBe(runUrl);
			expect(result.launchTicket).toBeUndefined();
			expect(jwtService.signAsync).not.toHaveBeenCalled();
		},
	);

	it('preserves the agreement gate before returning a direct launch URL', async () => {
		const { command, documents, license } = createCommand(90, 3600, false);
		const agreement = { id: 'revision-id', documentUrl: 'https://example.test/terms' };
		license.gameVersion.eulaRevision = agreement;
		documents.requiredAgreement.mockResolvedValue(agreement);

		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

		expect(result.requiredAgreement).toEqual(agreement);
		expect(result.launchUrl).toBeUndefined();
	});

	it('launches directly after accepting the assigned revision', async () => {
		const { command, documents, license } = createCommand(90, 3600, false);
		license.gameVersion.eulaRevision = { id: 'accepted' };
		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));
		expect(documents.requiredAgreement).toHaveBeenCalledWith(userId, license.gameVersion.id);
		expect(result.launchUrl).toBe(license.gameVersion.runUrl);
	});

	it.each(['expired', 'missing runtime'])('rejects direct launch for %s', async reason => {
		const { command, license } = createCommand(90, 3600, false);
		if (reason === 'expired') license.isActive = () => false;
		else license.gameVersion.runUrl = '';
		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));
		expect(result.validationResult).toBeDefined();
		expect(result.launchUrl).toBeUndefined();
	});

	it.each(['ftp://games.example.test/', 'http://user:pass@games.example.test/', 'https://user:pass@games.example.test/'])(
		'rejects an unsafe direct launch URL',
		async (url) => {
			const { command, license } = createCommand(90, 3600, false);
			license.gameVersion.runUrl = url;

			const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

			expect(result.validationResult).toBeDefined();
			expect(result.launchUrl).toBeUndefined();
		},
	);

	it('requires the assigned agreement before signing a launch ticket', async () => {
		const { command, documents, jwtService, license } = createCommand(90, 3600);
		const agreement = { id: 'revision-id', documentUrl: 'https://example.test/terms' };
		license.gameVersion.eulaRevision = agreement;
		documents.requiredAgreement.mockResolvedValueOnce(agreement);

		const data = CreateGameLaunchTicketCommandData.create({ licenseId, userId });
		const blocked = await command.execute(data);

		expect(blocked.requiredAgreement).toEqual(agreement);
		expect(jwtService.signAsync).not.toHaveBeenCalled();
		expect((await command.execute(data)).launchTicket).toBe('signed-launch-ticket');
	});

	it('rejects a license for a version without a browser runtime', async () => {
		const { command, jwtService, license } = createCommand(90, 3600);
		license.gameVersion.runUrl = '';

		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

		expect(result.validationResult).toBeDefined();
		expect(jwtService.signAsync).not.toHaveBeenCalled();
	});

	it('uses the configured validity when it is shorter than the license term', async () => {
		const { command, jwtService } = createCommand(90, 3600);

		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

		expect(result.validForSeconds).toBe(90);
		expect(jwtService.signAsync).toHaveBeenCalledWith(
			expect.objectContaining({ purpose: 'game_launch', licenseId, sub: userId }),
			expect.objectContaining({ expiresIn: 90 }),
		);
	});

	it('keeps the license end date and rejects launches after the inclusive UTC support date', async () => {
		const { command, jwtService, license } = createCommand(90, 3600);
		const endAt = license.endAt;
		license.gameVersion.supportedUntil = '2026-09-27';
		const data = CreateGameLaunchTicketCommandData.create({ licenseId, userId });

		expect((await command.execute(data)).validForSeconds).toBe(90);
		jest.setSystemTime(new Date('2026-09-28T00:00:00.000Z'));
		expect((await command.execute(data)).validationResult?.errorMessage).toContain('unavailable for launch');
		expect(jwtService.signAsync).toHaveBeenCalledTimes(1);
		expect(license.endAt).toBe(endAt);
	});

	it('caps ticket validity at the license expiry', async () => {
		const { command, jwtService } = createCommand(90, 12);

		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

		expect(result.validForSeconds).toBe(12);
		expect(jwtService.signAsync).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({ expiresIn: 12 }));
	});

	it('does not issue a ticket when the license expires within the next second', async () => {
		const { command, jwtService } = createCommand(90, 0);

		const result = await command.execute(CreateGameLaunchTicketCommandData.create({ licenseId, userId }));

		expect(result.validationResult?.errorMessage).toContain('unavailable for launch');
		expect(jwtService.signAsync).not.toHaveBeenCalled();
	});
});