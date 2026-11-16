import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
	IsIn,
	IsNotEmpty,
	IsOptional,
	IsString,
	IsUUID,
	Matches,
	MaxLength,
} from 'class-validator';
import type { Transporter } from 'nodemailer';

import accountConfig from '../../../../../../config/account';
import { CommandResult } from '../../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../../lib/factory/static.factory';
import { MailerClient } from '../../../../infrastructure/nodemailer/nodemailer.module';
import { Validator } from '../../../../infrastructure/validation/validator/validator';
import { UserEntityRepository } from '../../../user/repository/user.entity.repository';
import { CLASSROOM_RETURN_PATH_PATTERN } from './classroom.return.path';

export class SendConfirmEmailAddressEmailCommandData extends StaticFactory {

	@IsNotEmpty()
	@IsUUID()
	userId!: string;

	@IsString()
	@IsNotEmpty()
	token!: string;

	@IsOptional()
	@IsString()
	@MaxLength(200)
	@Matches(CLASSROOM_RETURN_PATH_PATTERN)
	backTo?: string;

	@IsOptional()
	@IsIn(['en', 'es'])
	locale?: 'en' | 'es';

}

export class SendConfirmEmailAddressEmailCommandResult extends CommandResult {

}

@Injectable()
export class SendConfirmEmailAddressEmailCommand {

	constructor(
		@Inject(MailerClient()) private readonly mailer: Transporter,
		@Inject(accountConfig.KEY) private readonly config: ConfigType<typeof accountConfig>,
		private readonly userRepository: UserEntityRepository,
		private readonly validator: Validator,
	) {
	}

	async execute(data: SendConfirmEmailAddressEmailCommandData): Promise<SendConfirmEmailAddressEmailCommandResult> {
		const validationResult = await this.validator.validate(data);

		if (!!validationResult) {
			return SendConfirmEmailAddressEmailCommandResult.fail({ validationResult });
		}

		const user = await this.userRepository.findOneBy({ id: data.userId });

		if (!user) {
			return SendConfirmEmailAddressEmailCommandResult.fail({ isNotFound: true });
		}

		const confirmEmailUrl = new URL(this.config.confirmEmailUrl!);
		confirmEmailUrl.searchParams.set('token', data.token);
		if (data.backTo) {
			confirmEmailUrl.searchParams.set('backTo', data.backTo);
		}
		if (data.locale === 'es' && !confirmEmailUrl.pathname.startsWith('/es/')) {
			confirmEmailUrl.pathname = `/es${confirmEmailUrl.pathname}`;
		}

		await this.mailer.sendMail({
			from: this.config.confirmEmailFrom,
			subject: this.config.confirmEmailSubject,
			text: `Confirm your email address: ${confirmEmailUrl.toString()}`,
			to: user.email,
		});

		return SendConfirmEmailAddressEmailCommandResult.success();
	}

}
