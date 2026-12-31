import { GamePaymentAttemptRepository } from './game.payment.attempt.repository';

describe(GamePaymentAttemptRepository.name, () => {
	it('pages the authenticated user’s section payments with a stable tie breaker', async () => {
		const repository = { findAndCount: jest.fn().mockResolvedValue([[{ id: 'attempt' }], 15]) };
		const paymentAttemptRepository = new GamePaymentAttemptRepository(
			repository as never,
			{ getEntityManager: jest.fn().mockReturnValue(undefined) } as never,
		);

		await expect(paymentAttemptRepository.findAllByUserId('user', true, { limit: 10, offset: 10 })).resolves.toEqual({
			attemptList: [{ id: 'attempt' }], totalItemCount: 15,
		});
		expect(repository.findAndCount).toHaveBeenCalledWith(
			{ user: 'user', sectionGameListing: { $ne: null } },
			expect.objectContaining({ limit: 10, offset: 10, orderBy: { createdAt: 'DESC', id: 'DESC' } }),
		);
	});

	it('populates the public listing when reloading a locked attempt by id', async () => {
		const attempt = { id: 'attempt-id' };
		const repository = { findOne: jest.fn().mockResolvedValue(attempt) };
		const paymentAttemptRepository = new GamePaymentAttemptRepository(
			repository as never,
			{ getEntityManager: jest.fn().mockReturnValue(undefined) } as never,
		);

		await paymentAttemptRepository.findByIdForUpdate(attempt.id);

		expect(repository.findOne).toHaveBeenNthCalledWith(
			2,
			{ id: attempt.id },
			expect.objectContaining({ populate: expect.arrayContaining(['publicListing']) }),
		);
	});

	it('populates the public listing when reloading a locked attempt by Checkout Session', async () => {
		const attempt = { id: 'attempt-id' };
		const repository = { findOne: jest.fn().mockResolvedValue(attempt) };
		const paymentAttemptRepository = new GamePaymentAttemptRepository(
			repository as never,
			{ getEntityManager: jest.fn().mockReturnValue(undefined) } as never,
		);

		await paymentAttemptRepository.findByCheckoutSessionIdForUpdate('cs_test_123');

		expect(repository.findOne).toHaveBeenNthCalledWith(
			2,
			{ stripeCheckoutSessionId: 'cs_test_123' },
			expect.objectContaining({ populate: expect.arrayContaining(['publicListing']) }),
		);
	});
});