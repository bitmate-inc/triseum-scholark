import { Injectable } from '@nestjs/common';

import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';

@Injectable()
export class GetUserCheckoutStatusQuery {

	constructor(private readonly paymentAttemptRepository: GamePaymentAttemptRepository) {}

	async execute(checkoutSessionId: string, userId: string) {
		const attempt = await this.paymentAttemptRepository.findByCheckoutSessionIdAndUser(checkoutSessionId, userId);
		return attempt && { status: attempt.status };
	}

}
