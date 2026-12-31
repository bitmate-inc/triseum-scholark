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
import { SECTION_RETURN_PATH_PATTERN } from './section.return.path';

export class SendResetPasswordEmailCommandData extends StaticFactory {

	@IsOptional()
	@IsString()
	@MaxLength(200)
	@Matches(SECTION_RETURN_PATH_PATTERN)
	backTo?: string;

	@IsOptional()
	@IsIn(['en', 'es'])
	locale?: 'en' | 'es';

	@IsNotEmpty()
	@IsUUID()
	userId!: string;

	@IsString()
	@IsNotEmpty()
	token!: string;

}

export class SendResetPasswordEmailCommandResult extends CommandResult {

}

@Injectable()
export class SendResetPasswordEmailCommand {

	constructor(
		@Inject(MailerClient()) private readonly mailer: Transporter,
		@Inject(accountConfig.KEY) private readonly config: ConfigType<typeof accountConfig>,
		private readonly userRepository: UserEntityRepository,
		private readonly validator: Validator,
	) {
	}

	async execute(data: SendResetPasswordEmailCommandData): Promise<SendResetPasswordEmailCommandResult> {
		const validationResult = await this.validator.validate(data);

		if (!!validationResult) {
			return SendResetPasswordEmailCommandResult.fail({ validationResult });
		}

		const user = await this.userRepository.findOneBy({ id: data.userId });

		if (!user) {
			return SendResetPasswordEmailCommandResult.fail({ isNotFound: true });
		}

		const passwordResetUrl = new URL(this.config.updatePasswordUrl!.replace(':token', data.token));
		if (data.backTo) passwordResetUrl.searchParams.set('backTo', data.backTo);
		if (data.locale === 'es' && !passwordResetUrl.pathname.startsWith('/es/')) {
			passwordResetUrl.pathname = `/es${passwordResetUrl.pathname}`;
		}

		await this.mailer.sendMail({
			from: this.config.resetPasswordEmailFrom,
			subject: this.config.resetPasswordEmailSubject,
			text: `Reset your password: ${passwordResetUrl}`,
			to: user.email,
		});

		return SendResetPasswordEmailCommandResult.success();
	}

}
