import { EntityRepository, LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';

@Injectable()
export class GamePaymentAttemptRepository extends MikroOrmEntityRepository<GamePaymentAttempt> {

	constructor(
		@InjectRepository(GamePaymentAttempt) repository: EntityRepository<GamePaymentAttempt>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(GamePaymentAttempt, repository, transactionContext);
	}

	async findByCheckoutSessionId(stripeCheckoutSessionId: string): Promise<GamePaymentAttempt | undefined> {
		return (await this.repository.findOne(
			{ stripeCheckoutSessionId },
			{ populate: ['sectionGameListing', 'customization', 'publicListing'], refresh: true },
		)) ?? undefined;
	}

	async findById(id: string): Promise<GamePaymentAttempt | undefined> {
		return (await this.repository.findOne(
			{ id },
			{ populate: ['sectionGameListing', 'customization', 'publicListing'], refresh: true },
		)) ?? undefined;
	}

	// Listing edits lock the listing before moving its attempts to an archived row.
	async lockListingForFulfillment(attemptId: string | undefined, checkoutSessionId: string): Promise<void> {
		const em = this.repository.getEntityManager() as EntityManager;
		const [attempt] = await em.execute<{ public_listing_id?: string; section_game_listing_id?: string }[]>(`
			SELECT public_listing_id, section_game_listing_id FROM game_payment_attempt
			WHERE ${attemptId ? 'id' : 'stripe_checkout_session_id'} = ?
		`, [attemptId ?? checkoutSessionId]);
		if (attempt?.section_game_listing_id) {
			await em.execute('SELECT id FROM section_game_listing WHERE id = ? FOR UPDATE', [attempt.section_game_listing_id]);
		} else if (attempt?.public_listing_id) {
			await em.execute('SELECT id FROM public_game_listing WHERE id = ? FOR UPDATE', [attempt.public_listing_id]);
		}
	}

	async findByIdForUpdate(id: string): Promise<GamePaymentAttempt | undefined> {
		const attempt = await this.repository.findOne({ id }, { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });
		return attempt ? this.findById(id) : undefined;
	}

	async findByCheckoutSessionIdForUpdate(stripeCheckoutSessionId: string): Promise<GamePaymentAttempt | undefined> {
		const attempt = await this.repository.findOne(
			{ stripeCheckoutSessionId },
			{ lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true },
		);
		return attempt ? this.findByCheckoutSessionId(stripeCheckoutSessionId) : undefined;
	}

	async findAllByUserId(userId: string, sectionOnly = false, page?: { limit: number; offset: number }) {
		const filter = { user: userId, ...(sectionOnly ? { sectionGameListing: { $ne: null } } : {}) };
		const options = {
			orderBy: { createdAt: 'DESC', id: 'DESC' },
			populate: ['publicListing.gameVersion.game', 'sectionGameListing.gameVersion.game'],
		} as const;
		if (!page) {
			return { attemptList: await this.repository.find(filter, options) };
		}
		const [attemptList, totalItemCount] = await this.repository.findAndCount(filter, { ...options, ...page });
		return { attemptList, totalItemCount };
	}

	async findByIdAndUser(id: string, userId: string): Promise<GamePaymentAttempt | undefined> {
		return (await this.repository.findOne(
			{ id, user: userId },
			{
				populate: [
					'publicListing.gameVersion.game',
					'sectionGameListing.gameVersion.game',
				],
			},
		)) ?? undefined;
	}

	async findByCheckoutSessionIdAndUser(
		stripeCheckoutSessionId: string,
		userId: string,
	): Promise<Pick<GamePaymentAttempt, 'status'> | undefined> {
		return (await this.repository.findOne(
			{ stripeCheckoutSessionId, user: userId },
			{ fields: ['status'] },
		)) ?? undefined;
	}

	async findUnresolvedByUserAndPublicListing(userId: string, publicListingId: string, language: string): Promise<GamePaymentAttempt | undefined> {
		return (await this.repository.findOne(
			{
				language,
				user: userId,
				status: { $in: [GamePaymentAttemptStatus.PENDING, GamePaymentAttemptStatus.RECONCILIATION_REQUIRED] },
				$or: [{ publicListing: publicListingId }, { publicListing: { revisionOf: publicListingId } }],
			},
			{ orderBy: { status: 'DESC', createdAt: 'DESC' }, populate: ['user', 'publicListing'], refresh: true },
		)) ?? undefined;
	}

	async findUnresolvedByUserAndSectionGameListing(userId: string, sectionGameListingId: string): Promise<GamePaymentAttempt | undefined> {
		return (await this.repository.findOne(
			{
				user: userId,
				status: { $in: [GamePaymentAttemptStatus.PENDING, GamePaymentAttemptStatus.RECONCILIATION_REQUIRED] },
				$or: [{ sectionGameListing: sectionGameListingId }, { sectionGameListing: { revisionOf: sectionGameListingId } }],
			},
			{ orderBy: { status: 'DESC', createdAt: 'DESC' }, populate: ['user', 'sectionGameListing'], refresh: true },
		)) ?? undefined;
	}

	async markUnlinkedAttemptAsFailed(id: string): Promise<void> {
		await this.repository.nativeUpdate(
			{ id, status: GamePaymentAttemptStatus.PENDING, stripeCheckoutSessionId: null },
			{ status: GamePaymentAttemptStatus.FAILED },
		);
	}

	async recordFulfillmentFailure(id: string, stripeCheckoutSessionId: string, stripePaymentIntentId?: string): Promise<void> {
		await this.repository.nativeUpdate(
			{
				id,
				status: { $ne: GamePaymentAttemptStatus.FULFILLED },
				$or: [{ stripeCheckoutSessionId: null }, { stripeCheckoutSessionId }],
			},
			{
				fulfillmentFailureMessage: 'License issuance failed. Check the payment and retry fulfillment.',
				status: GamePaymentAttemptStatus.RECONCILIATION_REQUIRED,
				stripeCheckoutSessionId,
				stripePaymentIntentId,
			},
		);
	}

}
