import type Stripe from 'stripe';

import { StripeCheckoutGateway } from '../../../infrastructure/stripe/stripe.checkout.gateway';
import { GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { ReconcileGamePaymentCommand } from './reconcile.game.payment.command';
import { RevalidateGamePaymentAttemptCommand } from './revalidate.game.payment.attempt.command';

function createCommand(sessionOverrides: Partial<Stripe.Checkout.Session> = {}) {
	const attempt = {
		sectionGameListing: undefined,
		id: '00000000-0000-4000-8000-000000000005',
		price: { currency: 'USD', minorUnitAmount: 1200 },
		publicListing: { id: '00000000-0000-4000-8000-000000000002' },
		status: GamePaymentAttemptStatus.PENDING,
		stripeCheckoutSessionId: 'cs_test_123',
		user: { id: '00000000-0000-4000-8000-000000000001' },
	};
	const session = {
		amount_total: 1200,
		client_reference_id: '00000000-0000-4000-8000-000000000001',
		currency: 'usd',
		id: 'cs_test_123',
		metadata: {
			attemptId: '00000000-0000-4000-8000-000000000005',
			listingId: '00000000-0000-4000-8000-000000000002',
			purchaseType: 'public',
			userId: '00000000-0000-4000-8000-000000000001',
		},
		payment_intent: 'pi_test_456',
		payment_status: 'unpaid',
		status: 'open',
		...sessionOverrides,
	} as Stripe.Checkout.Session;
	const stripe = {
		checkout: {
			sessions: {
				retrieve: jest.fn().mockResolvedValue(session),
				expire: jest.fn().mockResolvedValue({ ...session, status: 'expired' }),
			},
		},
		paymentIntents: { retrieve: jest.fn().mockResolvedValue({ status: 'processing' }) },
	};
	const redisClient = { set: jest.fn().mockResolvedValue('OK') };
	const paymentAttemptRepository = {
		findByIdAndUser: jest.fn().mockResolvedValue(attempt),
		findByIdForUpdate: jest.fn().mockResolvedValue(attempt),
		save: jest.fn().mockImplementation(async (value) => value),
	};
	const fulfillGamePaymentCommand = {
		execute: jest.fn().mockImplementation(async () => {
			attempt.status = GamePaymentAttemptStatus.FULFILLED;
			return attempt.status;
		}),
	};
	const unitOfWork = { transactional: jest.fn((work: () => Promise<unknown>) => work()) };
	const reconcile = new ReconcileGamePaymentCommand(
		new StripeCheckoutGateway(stripe as unknown as Stripe),
		paymentAttemptRepository as never,
		fulfillGamePaymentCommand as never,
		unitOfWork as never,
	);

	const command = new RevalidateGamePaymentAttemptCommand(redisClient as never, paymentAttemptRepository as never, reconcile);

	return { attempt, command, fulfillGamePaymentCommand, paymentAttemptRepository, redisClient, stripe, unitOfWork };
}

describe(RevalidateGamePaymentAttemptCommand.name, () => {
	it('retrieves the stored session and fulfills it when Stripe confirms payment', async () => {
		const context = createCommand({ payment_status: 'paid', status: 'complete' });

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.resolves.toEqual({ status: GamePaymentAttemptStatus.FULFILLED });
		expect(context.stripe.checkout.sessions.retrieve).toHaveBeenCalledWith('cs_test_123');
		expect(context.redisClient.set).toHaveBeenCalledWith(
			`scholark:billing:payment-revalidation:${context.attempt.id}`,
			'checking',
			{ condition: 'NX', expiration: { type: 'EX', value: 10 } },
		);
		expect(context.fulfillGamePaymentCommand.execute).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'cs_test_123' }),
			`revalidation:${context.attempt.id}`,
			'revalidation',
		);
	});

	it('rejects repeated checks during the shared cooldown', async () => {
		const context = createCommand();
		context.redisClient.set.mockResolvedValue(null);

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.rejects.toThrow('Please wait before checking this payment again');
		expect(context.stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
	});

	it('leaves an open unpaid session pending', async () => {
		const context = createCommand({ url: 'https://checkout.stripe.test/session' });

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.resolves.toEqual({ checkoutUrl: 'https://checkout.stripe.test/session', status: GamePaymentAttemptStatus.PENDING });
		expect(context.fulfillGamePaymentCommand.execute).not.toHaveBeenCalled();
		expect(context.paymentAttemptRepository.save).not.toHaveBeenCalled();
	});

	it('marks an expired session failed', async () => {
		const context = createCommand({ status: 'expired' });

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.resolves.toEqual({ status: GamePaymentAttemptStatus.FAILED });
		expect(context.paymentAttemptRepository.save).toHaveBeenCalledWith(context.attempt);
	});

	it('expires an open session archived during the Stripe read without returning its URL', async () => {
		const context = createCommand({ url: 'https://checkout.stripe.test/session' });
		const archived = { ...context.attempt, publicListing: { id: 'archive', revisionOf: context.attempt.publicListing.id } };
		context.paymentAttemptRepository.findByIdForUpdate.mockResolvedValue(archived);

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.resolves.toEqual({ status: GamePaymentAttemptStatus.FAILED });
		expect(context.stripe.checkout.sessions.expire).toHaveBeenCalledWith('cs_test_123');
	});

	it('does not return a Checkout URL when session metadata does not match the attempt', async () => {
		const context = createCommand({ metadata: { attemptId: 'another-attempt' } as Stripe.Metadata });

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.rejects.toThrow('Stripe Checkout metadata does not match the payment attempt');
	});

	it('marks a complete session failed when its PaymentIntent is terminal', async () => {
		const context = createCommand({ status: 'complete' });
		(context.stripe.paymentIntents.retrieve as jest.Mock).mockResolvedValue({ status: 'requires_payment_method' });

		await expect(context.command.execute(context.attempt.id, context.attempt.user.id))
			.resolves.toEqual({ status: GamePaymentAttemptStatus.FAILED });
		expect(context.stripe.paymentIntents.retrieve).toHaveBeenCalledWith('pi_test_456');
	});

	it('does not disclose attempts that do not belong to the user', async () => {
		const context = createCommand();
		context.paymentAttemptRepository.findByIdAndUser.mockResolvedValue(undefined);

		await expect(context.command.execute(context.attempt.id, 'another-user')).resolves.toBeUndefined();
		expect(context.stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
	});
});
