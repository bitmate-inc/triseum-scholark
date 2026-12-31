import type Stripe from 'stripe';

import { StripeCheckoutGateway } from '../../../infrastructure/stripe/stripe.checkout.gateway';
import { GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import {
	CreateGameCheckoutCommand,
	CreateGameCheckoutCommandData,
	CreateSectionGameListingCheckoutCommandData
} from './create.game.checkout.command';
import { ReconcileGamePaymentCommand } from './reconcile.game.payment.command';

function createContext(purchaseType: 'public' | 'section', sessionOverrides: Partial<Stripe.Checkout.Session> = {}, licenseEndAt?: Date) {
	const user = { id: '00000000-0000-4000-8000-000000000001' };
	const game = {
		id: '00000000-0000-4000-8000-000000000002',
		isPublished: jest.fn().mockReturnValue(true),
		publishedAt: new Date(Date.now() - 1000),
		slug: 'test-game',
		title: 'Test Game',
	};
	const gameVersion = { game, publishedAt: game.publishedAt, runUrl: 'https://games.test', id: '00000000-0000-4000-8000-000000000007', isPublished: jest.fn().mockReturnValue(true) };
	const priceGroup = {
		id: '00000000-0000-4000-8000-000000000008',
		languageList: { getItems: () => [{ language: 'en' }] },
		price: { currency: 'USD', minorUnitAmount: 1200 },
	};
	const publicListing = {
		canBeAcquired: jest.fn().mockReturnValue(true),
		gameVersion,
		id: '00000000-0000-4000-8000-000000000003',
		endAt: new Date(Date.now() + 86400000),
		priceGroupList: { getItems: () => [priceGroup] },
		publishedAt: new Date(Date.now() - 1000),
	};
	const sectionGameListing = {
		publishedAt: game.publishedAt,
		endAt: publicListing.endAt,
		canBeAcquired: jest.fn().mockReturnValue(true),
		customization: undefined,
		designatedPayor: 'student',
		courseType: 'standard',
		gameVersion,
		id: '00000000-0000-4000-8000-000000000004',
		isAvailable: jest.fn().mockReturnValue(true),
		language: 'en',
		licenseDurationDays: licenseEndAt ? undefined : 180,
		licenseEndAt,
		price: priceGroup.price,
	};
	const attempt = {
		sectionGameListing: purchaseType === 'section' ? sectionGameListing : undefined,
		courseType: 'standard',
		id: '00000000-0000-4000-8000-000000000005',
		price: { currency: 'USD', minorUnitAmount: 1200 },
		publicListing: purchaseType === 'public' ? publicListing : undefined,
		language: 'en',
		status: GamePaymentAttemptStatus.PENDING,
		stripeCheckoutSessionId: 'cs_test_existing',
		user,
	};
	const checkoutSession = {
		amount_total: 1200,
		client_reference_id: user.id,
		currency: 'usd',
		id: 'cs_test_existing',
		metadata: {
			attemptId: attempt.id,
			sectionGameListingId: purchaseType === 'section' ? sectionGameListing.id : '',
			listingId: purchaseType === 'public' ? publicListing.id : sectionGameListing.id,
			purchaseType,
			userId: user.id,
		},
		payment_intent: 'pi_test_existing',
		payment_status: 'unpaid',
		status: 'open',
		url: 'https://checkout.stripe.test/existing',
		...sessionOverrides,
	} as Stripe.Checkout.Session;
	const paymentAttemptRepository = {
		findUnresolvedByUserAndPublicListing: jest.fn().mockResolvedValue(purchaseType === 'public' ? attempt : undefined),
		findUnresolvedByUserAndSectionGameListing: jest.fn().mockResolvedValue(purchaseType === 'section' ? attempt : undefined),
		findByIdForUpdate: jest.fn().mockResolvedValue(attempt),
		markUnlinkedAttemptAsFailed: jest.fn(),
		save: jest.fn().mockImplementation(async (entity) => {
			if (!entity.id) {
				entity.id = '00000000-0000-4000-8000-000000000006';
				paymentAttemptRepository.findByIdForUpdate.mockResolvedValue(entity);
			}
			return entity;
		}),
	};
	const stripe = {
		checkout: {
			sessions: {
				create: jest.fn().mockImplementation(async (params) => ({
					...checkoutSession,
					amount_total: params.line_items[0].price_data.unit_amount,
					id: 'cs_test_new',
					metadata: params.metadata,
					status: 'open',
					url: 'https://checkout.stripe.test/new',
				})),
				retrieve: jest.fn().mockResolvedValue(checkoutSession),
			},
		},
		paymentIntents: { retrieve: jest.fn().mockResolvedValue({ status: 'processing' }) },
	};
	const fulfillGamePaymentCommand = {
		execute: jest.fn().mockImplementation(async () => {
			attempt.status = GamePaymentAttemptStatus.FULFILLED;
			return attempt.status;
		}),
	};
	const redisClient = {
		eval: jest.fn().mockResolvedValue(1),
		set: jest.fn().mockResolvedValue('OK'),
	};
	const checkout = new StripeCheckoutGateway(stripe as unknown as Stripe);
	let transactionActive = false;
	const unitOfWork = {
		transactional: async (work: () => Promise<unknown>) => {
			transactionActive = true;
			try {
				return await work();
			} finally {
				transactionActive = false;
			}
		},
	};
	const reconcile = new ReconcileGamePaymentCommand(
		checkout,
		paymentAttemptRepository as never,
		fulfillGamePaymentCommand as never,
		unitOfWork as never,
	);
	const command = new CreateGameCheckoutCommand(
		{ validate: jest.fn().mockResolvedValue(undefined) } as never,
		{ findForAcquisition: jest.fn().mockResolvedValue(publicListing) } as never,
		{
			findActiveByUserAndConfiguration: jest.fn().mockResolvedValue(undefined),
			findByUserAndSectionGameListing: jest.fn().mockResolvedValue(undefined),
		} as never,
		{ findOneBy: jest.fn().mockResolvedValue(user) } as never,
		paymentAttemptRepository as never,
		{ findForAcquisition: jest.fn().mockResolvedValue(sectionGameListing) } as never,
		checkout,
		redisClient as never,
		{ portalUrl: 'https://portal.example.test' } as never,
		reconcile,
		unitOfWork as never,
	);

	return {
		transactionActive: () => transactionActive,
		checkoutSession,
		attempt,
		sectionGameListing,
		command,
		fulfillGamePaymentCommand,
		paymentAttemptRepository,
		publicListing,
		redisClient,
		stripe,
		user,
	};
}

describe(CreateGameCheckoutCommand.name, () => {
	it.each(['public', 'section'] as const)('uses the original price when retrying a %s payment attempt after a listing edit', async (purchaseType) => {
		const context = createContext(purchaseType);
		context.attempt.stripeCheckoutSessionId = '';
		context.publicListing.priceGroupList.getItems()[0]!.price.minorUnitAmount = 3000;

		if (purchaseType === 'public') {
			await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
				language: 'en', publicListingId: context.publicListing.id, userId: context.user.id,
			}));
		} else {
			await context.command.createSectionGameListingCheckout(CreateSectionGameListingCheckoutCommandData.create({
				sectionGameListingId: context.sectionGameListing.id, userId: context.user.id,
			}));
		}

		expect(context.stripe.checkout.sessions.create).toHaveBeenCalledWith(
			expect.objectContaining({ line_items: [expect.objectContaining({ price_data: expect.objectContaining({ unit_amount: 1200 }) })] }),
			expect.anything(),
		);
	});

	it.each(['public', 'section'] as const)('reuses the existing open %s Checkout Session', async (purchaseType) => {
		const context = createContext(purchaseType);
		const result = purchaseType === 'public'
			? await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({ language: 'en', publicListingId: context.publicListing.id, userId: context.user.id }))
			: await context.command.createSectionGameListingCheckout(CreateSectionGameListingCheckoutCommandData.create({ sectionGameListingId: context.sectionGameListing.id, userId: context.user.id }));

		expect(result.checkoutSessionId).toBe('cs_test_existing');
		expect(result.checkoutUrl).toBe('https://checkout.stripe.test/existing');
		expect(context.stripe.checkout.sessions.create).not.toHaveBeenCalled();
		expect(context.paymentAttemptRepository.save).not.toHaveBeenCalled();
	});

	it('fulfills an existing pending attempt when its session is already paid', async () => {
		const context = createContext('public', { payment_status: 'paid' });

		const result = await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}));

		expect(context.fulfillGamePaymentCommand.execute).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'cs_test_existing' }),
			`checkout-retry:${context.attempt.id}`,
			'revalidation',
		);
		expect(result.checkoutUrl).toBe(`https://portal.example.test/billing?attemptId=${context.attempt.id}`);
		expect(context.stripe.checkout.sessions.create).not.toHaveBeenCalled();
	});

	it('snapshots the public listing end date on a new payment attempt', async () => {
		const context = createContext('public');
		(context.paymentAttemptRepository.findUnresolvedByUserAndPublicListing as jest.Mock).mockResolvedValue(undefined);

		await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}));

		expect(context.paymentAttemptRepository.save).toHaveBeenCalledWith(expect.objectContaining({
			publicListingEndAtSnapshot: context.publicListing.endAt,
			publicListingEndAtSnapshotted: true,
		}));
	});

	it('snapshots the fixed license end date on a new section checkout', async () => {
		const licenseEndAt = new Date(Date.now() + 86_400_000);
		const context = createContext('section', {}, licenseEndAt);
		context.paymentAttemptRepository.findUnresolvedByUserAndSectionGameListing.mockResolvedValue(undefined);

		await context.command.createSectionGameListingCheckout(CreateSectionGameListingCheckoutCommandData.create({
			sectionGameListingId: context.sectionGameListing.id,
			userId: context.user.id,
		}));

		expect(context.paymentAttemptRepository.save).toHaveBeenCalledWith(expect.objectContaining({
			licenseDurationDays: undefined,
			licenseEndAt,
		}));
	});

	it('does not start another session while the existing payment is processing', async () => {
		const context = createContext('public', { status: 'complete' });

		const result = await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}));

		expect(result.validationResult).toBeDefined();
		expect(context.stripe.checkout.sessions.create).not.toHaveBeenCalled();
		expect(context.paymentAttemptRepository.save).not.toHaveBeenCalled();
	});

	it('marks an expired attempt failed before creating a replacement attempt', async () => {
		const context = createContext('public', { status: 'expired' });
		context.paymentAttemptRepository.findUnresolvedByUserAndPublicListing.mockResolvedValueOnce(context.attempt).mockResolvedValue(undefined);

		const result = await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}));

		expect(context.attempt.status).toBe(GamePaymentAttemptStatus.FAILED);
		expect(context.paymentAttemptRepository.save).toHaveBeenCalledTimes(3);
		expect(context.stripe.checkout.sessions.create).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({ idempotencyKey: 'scholark-checkout:00000000-0000-4000-8000-000000000006' }),
		);
		expect(result.checkoutSessionId).toBe('cs_test_new');
	});

	it('does not create a replacement if a concurrent webhook fulfilled the expired attempt', async () => {
		const context = createContext('public', { status: 'expired' });
		context.paymentAttemptRepository.findByIdForUpdate.mockResolvedValue({ ...context.attempt, status: GamePaymentAttemptStatus.FULFILLED });

		const result = await context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}));

		expect(result.checkoutUrl).toBe(`https://portal.example.test/billing?attemptId=${context.attempt.id}`);
		expect(context.stripe.checkout.sessions.create).not.toHaveBeenCalled();
		expect(context.paymentAttemptRepository.save).not.toHaveBeenCalled();
	});

	it('serializes simultaneous starts for the same purchase in Redis', async () => {
		const context = createContext('public');
		context.redisClient.set.mockResolvedValue(null);

		await expect(context.command.createGameCheckout(CreateGameCheckoutCommandData.create({
			language: 'en',
			publicListingId: context.publicListing.id,
			userId: context.user.id,
		}))).rejects.toMatchObject({ status: 429 });
		expect(context.paymentAttemptRepository.findUnresolvedByUserAndPublicListing).not.toHaveBeenCalled();
	});
});