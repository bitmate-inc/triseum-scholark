import { Injectable } from '@nestjs/common';

import { GamePaymentAttemptRepository } from '../repository/game.payment.attempt.repository';

@Injectable()
export class GetUserPaymentAttemptListQuery {

	constructor(private readonly paymentAttemptRepository: GamePaymentAttemptRepository) {}

	execute(userId: string, sectionOnly: boolean) {
		return this.paymentAttemptRepository.findAllByUserId(userId, sectionOnly);
	}

}
