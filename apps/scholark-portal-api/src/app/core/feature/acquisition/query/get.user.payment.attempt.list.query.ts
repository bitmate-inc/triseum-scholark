import { Injectable } from '@nestjs/common';

import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';

@Injectable()
export class GetUserPaymentAttemptListQuery {

	constructor(private readonly paymentAttemptRepository: GamePaymentAttemptRepository) {}

	async execute(userId: string, sectionOnly: boolean, page?: { limit: number; offset: number }, attemptId?: string) {
		const result = await this.paymentAttemptRepository.findAllByUserId(userId, sectionOnly, page);
		if (!attemptId || result.attemptList.some(({ id }) => id === attemptId)) {
			return { ...result, selectedAttempt: undefined };
		}

		const attempt = await this.paymentAttemptRepository.findByIdAndUser(attemptId, userId);
		return { ...result, selectedAttempt: sectionOnly && !attempt?.sectionGameListing ? undefined : attempt };
	}

}
