import type Stripe from 'stripe';

import { GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { FulfillGamePaymentCommand } from './fulfill.game.payment.command';

function createCommand(purchaseType: 'public' | 'section') {
	const user = { id: '00000000-0000-4000-8000-000000000001' };
	const publicListing = purchaseType === 'public' ? { id: '00000000-0000-4000-8000-000000000002' } : undefined;
	const sectionGameListing = purchaseType === 'section' ? { id: '00000000-0000-4000-8000-000000000004' } : undefined;
	const attempt = {
		sectionGameListing,
		courseType: 'standard',
		customization: undefined,
		id: '00000000-0000-4000-8000-000000000005',
		licenseDurationDays: 90,
		price: { currency: 'USD', minorUnitAmount: 1200 },
		language: 'en',
		publicListing,
		stripeCheckoutSessionId: undefined as string | undefined,
		status: GamePaymentAttemptStatus.PENDING,
		user,
	};
	const session = {
		amount_total: 1200,
		client_reference_id: user.id,
		currency: 'usd',
		id: 'cs_test_123',
		metadata: {
			attemptId: attempt.id,
			sectionGameListingId: sectionGameListing?.id,
			listingId: publicListing?.id ?? sectionGameListing?.id,
			purchaseType,
			userId: user.id,
		},
		payment_intent: 'pi_test_456',
		payment_status: 'paid',
	} as unknown as Stripe.Checkout.Session;
	const paymentAttemptRepository = {
		lockListingForFulfillment: jest.fn(),
		recordFulfillmentFailure: jest.fn(),
		findByIdForUpdate: jest.fn().mockResolvedValue(attempt),
		findByCheckoutSessionIdForUpdate: jest.fn().mockResolvedValue(attempt),
		save: jest.fn().mockImplementation(async (value) => value),
	};
	const acquisitionEventRepository = { save: jest.fn().mockImplementation(async (event) => event) };
	const acquirePublicGameListingCommand = { execute: jest.fn().mockResolvedValue({ acquisition: { id: 'acquisition-id' } }) };
	const acquireSectionGameListingCommand = { execute: jest.fn().mockResolvedValue({ acquisition: { id: 'acquisition-id' } }) };
	const unitOfWork = { transactional: jest.fn((work: () => Promise<unknown>) => work()) };
	const command = new FulfillGamePaymentCommand(
		paymentAttemptRepository as never,
		acquisitionEventRepository as never,
		acquirePublicGameListingCommand as never,
		acquireSectionGameListingCommand as never,
		unitOfWork as never,
	);

	return {
		acquireSectionGameListingCommand,
		acquirePublicGameListingCommand,
		acquisitionEventRepository,
		attempt,
		command,
		paymentAttemptRepository,
		session,
	};
}

describe(FulfillGamePaymentCommand.name, () => {
	it.each(['public', 'section'] as const)('fulfills a paid %s attempt once', async (purchaseType) => {
		const context = createCommand(purchaseType);

		await context.command.execute(context.session, 'evt_test_789', 'webhook');

		const acquireCommand = purchaseType === 'public'
			? context.acquirePublicGameListingCommand
			: context.acquireSectionGameListingCommand;
		expect(acquireCommand.execute).toHaveBeenCalledTimes(1);
		expect(acquireCommand.execute).toHaveBeenCalledWith(expect.objectContaining({ paymentAttempt: context.attempt }));
		expect(context.attempt.status).toBe(GamePaymentAttemptStatus.FULFILLED);
		expect(context.attempt.stripeCheckoutSessionId).toBe('cs_test_123');
		expect(context.acquisitionEventRepository.save).toHaveBeenCalledWith(expect.objectContaining({
			correlationId: 'evt_test_789',
			metadata: expect.objectContaining({ source: 'webhook' }),
			providerReference: 'cs_test_123',
		}));
	});

	it('records paid attempts that cannot issue access and allows a later successful retry', async () => {
		const context = createCommand('section');
		context.acquireSectionGameListingCommand.execute.mockResolvedValueOnce({ validationResult: { errorMessage: 'License conflict' } });
		await expect(context.command.execute(context.session, 'webhook', 'webhook'))
			.resolves.toBe(GamePaymentAttemptStatus.RECONCILIATION_REQUIRED);
		expect(context.paymentAttemptRepository.save).toHaveBeenCalledWith(expect.objectContaining({
			fulfillmentFailureMessage: 'License conflict', stripePaymentIntentId: context.session.payment_intent,
		}));
		expect(context.acquisitionEventRepository.save).not.toHaveBeenCalled();
		await expect(context.command.execute(context.session, 'retry', 'revalidation')).resolves.toBe(GamePaymentAttemptStatus.FULFILLED);
		expect(context.acquisitionEventRepository.save).toHaveBeenCalledTimes(1);
	});

	it('preserves verified payment references after a failed transaction', async () => {
		const context = createCommand('public');
		context.acquirePublicGameListingCommand.execute.mockRejectedValueOnce(new Error('interrupted'));
		await expect(context.command.execute(context.session, 'webhook', 'webhook')).rejects.toThrow('interrupted');
		expect(context.paymentAttemptRepository.recordFulfillmentFailure).toHaveBeenCalledWith(
			context.attempt.id, context.session.id, context.session.payment_intent,
		);
	});

	it('does not fulfill a session whose amount differs from the stored attempt', async () => {
		const context = createCommand('public');
		const mismatchedSession = { ...context.session, amount_total: 1300 } as Stripe.Checkout.Session;

		await expect(context.command.execute(mismatchedSession, 'evt_test_789', 'webhook'))
			.rejects.toThrow('Stripe Checkout amount does not match the payment attempt');
		expect(context.acquirePublicGameListingCommand.execute).not.toHaveBeenCalled();
	});

	it('does not create another acquisition for an already fulfilled attempt', async () => {
		const context = createCommand('public');
		context.attempt.status = GamePaymentAttemptStatus.FULFILLED;

		await context.command.execute(context.session, 'evt_test_789', 'revalidation');

		expect(context.acquirePublicGameListingCommand.execute).not.toHaveBeenCalled();
	});
});