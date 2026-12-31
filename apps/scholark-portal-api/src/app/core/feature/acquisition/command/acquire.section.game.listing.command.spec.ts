import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { Game } from '../../game/model/game.entity';
import { GameVersion } from '../../game/model/game.version.entity';
import { AcquireSectionGameListingCommand, AcquireSectionGameListingCommandData } from './acquire.section.game.listing.command';

const userId = '00000000-0000-4000-8000-000000000001';
const sectionGameListingId = '00000000-0000-4000-8000-000000000002';
const gameVersionId = '00000000-0000-4000-8000-000000000003';

function createContext({
	createdAt = new Date('2024-06-01T00:00:00.000Z'),
	endAt = new Date('2024-07-01T00:00:00.000Z'),
	licenseEndAt = undefined as Date | undefined,
	gamePublishedAt = new Date('2024-01-01T00:00:00.000Z'),
	versionPublishedAt = new Date('2024-01-01T00:00:00.000Z'),
} = {}) {
	const user = { id: userId };
	const game = Object.assign(new Game(), { publishedAt: gamePublishedAt });
	const gameVersion = Object.assign(new GameVersion(), { game, id: gameVersionId, publishedAt: versionPublishedAt, runUrl: 'https://games.example.test/build/' });
	const sectionGameListing = Object.assign(new SectionGameListing(), {
		section: { institution: {} },
		courseType: 'standard',
		designatedPayor: 'student',
		endAt,
		gameVersion,
		id: sectionGameListingId,
		language: 'en',
		licenseDurationDays: licenseEndAt ? null : 180,
		licenseEndAt,
		publishedAt: new Date('2024-01-01T00:00:00.000Z'),
		startAt: new Date('2024-01-01T00:00:00.000Z'),
	});
	const paymentAttempt = {
		sectionGameListing: { id: sectionGameListingId },
		createdAt,
		courseType: 'standard',
		customization: undefined,
		language: 'en',
		licenseDurationDays: licenseEndAt ? null : 180,
		licenseEndAt,
		user,
		price: { currency: 'USD', minorUnitAmount: 1200 },
	};
	const userRepository = { findOneBy: jest.fn().mockResolvedValue(undefined) };
	const licenseRepository = { findByUserAndSectionGameListing: jest.fn(), save: jest.fn(async (value) => value) };
	const command = new AcquireSectionGameListingCommand(
		{ validate: jest.fn().mockResolvedValue(undefined) } as never,
		{ findForLicenseIssuance: jest.fn().mockResolvedValue(sectionGameListing) } as never,
		licenseRepository as never,
		{ save: jest.fn(async (value) => value) } as never,
		{ transactional: jest.fn((work: () => Promise<unknown>) => work()) } as never,
		userRepository as never,
	);

	return { sectionGameListing, command, game, gameVersion, paymentAttempt, userRepository, user, licenseRepository };
}

function execute(context: ReturnType<typeof createContext>) {
	return context.command.execute(AcquireSectionGameListingCommandData.create({
		sectionGameListingId,
		paymentAttempt: context.paymentAttempt as never,
		userId,
	}));
}

describe(AcquireSectionGameListingCommand.name, () => {
	it('checks listing availability at the payment-attempt time', async () => {
		const context = createContext();
		const canBeAcquired = jest.spyOn(context.sectionGameListing, 'canBeAcquired');
		const result = await execute(context);

		expect(canBeAcquired).toHaveBeenCalledWith(context.paymentAttempt.createdAt, true);
		expect(result.validationResult?.errorMessage).toContain('User not found');
	});

	it('rejects an attempt created outside the section listing window', async () => {
		const context = createContext({
			createdAt: new Date('2024-08-01T00:00:00.000Z'),
		});
		const result = await execute(context);

		expect(result.validationResult?.errorMessage).toContain('Section game listing not found');
		expect(context.userRepository.findOneBy).not.toHaveBeenCalled();
	});

	it('rejects fulfillment after the fixed access window has expired', async () => {
		const licenseEndAt = new Date('2024-06-15T00:00:00.000Z');
		const context = createContext({ licenseEndAt });
		context.userRepository.findOneBy.mockResolvedValue(context.user);
		context.paymentAttempt.licenseEndAt = new Date(licenseEndAt);

		const result = await execute(context);

		expect(result.validationResult?.errorMessage).toContain('fixed license expired');
		expect(result.acquisition).toBeUndefined();
		expect(context.licenseRepository.save).not.toHaveBeenCalled();
	});

	it('preserves the fixed end date when the listing ended but access remains available', async () => {
		const licenseEndAt = new Date(Date.now() + 86_400_000);
		const context = createContext({ licenseEndAt });
		context.userRepository.findOneBy.mockResolvedValue(context.user);

		const result = await execute(context);

		expect(result.license?.endAt).toEqual(licenseEndAt);
		expect(result.license?.isActive()).toBe(true);
	});

	it('rejects a checkout initiated on the fixed expiration date', async () => {
		const licenseEndAt = new Date('2024-06-15T00:00:00.000Z');
		const context = createContext({ licenseEndAt, createdAt: licenseEndAt });

		const result = await execute(context);

		expect(result.validationResult?.errorMessage).toContain('Section game listing not found');
		expect(context.userRepository.findOneBy).not.toHaveBeenCalled();
	});

	it.each([
		['game', { gamePublishedAt: new Date('2024-07-01T00:00:00.000Z') }],
		['game version', { versionPublishedAt: new Date('2024-07-01T00:00:00.000Z') }],
	] as const)('rejects an attempt created before the %s was published', async (_label, overrides) => {
		const context = createContext(overrides);
		const result = await execute(context);

		expect(result.validationResult?.errorMessage).toContain('Section game listing not found');
		expect(context.userRepository.findOneBy).not.toHaveBeenCalled();
	});
});
