import { Inject, Injectable } from '@nestjs/common';
import type { RedisClientType } from '@redis/client';

import { RedisClient } from '../../../infrastructure/redis/redis.module';
import { ApplicationError } from '../../../shared/application.error';
import { GamePaymentAttemptStatus } from '../model/game.payment.attempt.entity';
import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';
import { ReconcileGamePaymentCommand } from './reconcile.game.payment.command';

@Injectable()
export class RevalidateGamePaymentAttemptCommand {

	constructor(
		@Inject(RedisClient()) private readonly redisClient: RedisClientType,
		private readonly paymentAttemptRepository: GamePaymentAttemptRepository,
		private readonly reconcileGamePaymentCommand: ReconcileGamePaymentCommand,
	) {}

	async execute(attemptId: string, userId: string): Promise<{ checkoutUrl?: string; status: GamePaymentAttemptStatus } | undefined> {
		const attempt = await this.paymentAttemptRepository.findByIdAndUser(attemptId, userId);
		if (!attempt) {
			return undefined;
		}
		if (!attempt.stripeCheckoutSessionId || (attempt.status !== GamePaymentAttemptStatus.PENDING
			&& attempt.status !== GamePaymentAttemptStatus.RECONCILIATION_REQUIRED)) {
			return { status: attempt.status };
		}
		const cooldown = await this.redisClient.set(
			`scholark:billing:payment-revalidation:${attempt.id}`,
			'checking',
			{ condition: 'NX', expiration: { type: 'EX', value: 10 } },
		);
		if (cooldown !== 'OK') {
			throw new ApplicationError('rate_limited', 'Please wait before checking this payment again');
		}

		const { status, checkoutUrl } = await this.reconcileGamePaymentCommand.execute(attempt, `revalidation:${attempt.id}`);
		return { status, checkoutUrl };
	}

}
