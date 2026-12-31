import {
	Controller,
	Headers,
	HttpCode,
	Post,
	Req,
} from '@nestjs/common';
import type { Request } from 'express';

import { ProcessGamePaymentWebhookCommand } from '../../core/feature/acquisition/command/process.game.payment.webhook.command';

@Controller('api/v1/stripe')
export class StripeWebhookController {

	constructor(private readonly processGamePaymentWebhookCommand: ProcessGamePaymentWebhookCommand) {}

	@Post('webhook')
	@HttpCode(200)
	async processWebhook(
		@Req() request: Request,
		@Headers('stripe-signature') signature?: string,
	): Promise<void> {
		await this.processGamePaymentWebhookCommand.execute(Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0), signature ?? '');
	}

}