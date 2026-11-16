import type { ConfigType } from '@nestjs/config';
import type { Transporter } from 'nodemailer';

import accountConfig from '../../../../../../config/account';
import { Validator } from '../../../../infrastructure/validation/validator/validator';
import { UserEntityRepository } from '../../../user/repository/user.entity.repository';
import {
	SendConfirmEmailAddressEmailCommand,
	SendConfirmEmailAddressEmailCommandData,
} from './send.confirm.email-address.email.command';

describe(SendConfirmEmailAddressEmailCommand.name, () => {
	const userId = '00000000-0000-4000-8000-000000000001';
	const token = 'confirm-token';
	const backTo = '/classroom-game-listing/00000000-0000-4000-8000-000000000123/acquire';
	const email = 'student@example.test';
	const config = {
		confirmEmailFrom: 'ScholArk <no-reply@example.test>',
		confirmEmailSubject: 'Confirm your account',
		confirmEmailUrl: 'https://portal.example.test/auth/confirm-email?token=:token',
	} as ConfigType<typeof accountConfig>;

	function createCommand() {
		const mailer = { sendMail: jest.fn().mockResolvedValue({}) } as unknown as Transporter;
		const userRepository = {
			findOneBy: jest.fn().mockResolvedValue({ email }),
		} as unknown as UserEntityRepository;
		const command = new SendConfirmEmailAddressEmailCommand(
			mailer,
			config,
			userRepository,
			new Validator(),
		);

		return { command, mailer, userRepository };
	}

	it('adds a validated return path and Spanish locale to the confirmation URL', async () => {
		const { command, mailer } = createCommand();
		const result = await command.execute(SendConfirmEmailAddressEmailCommandData.create({
			backTo,
			locale: 'es',
			token,
			userId,
		}));
		const mail = (mailer.sendMail as jest.Mock).mock.calls[0]?.[0] as { text: string };
		const confirmationUrl = new URL(mail.text.replace('Confirm your email address: ', ''));

		expect(result.validationResult).toBeUndefined();
		expect(confirmationUrl.pathname).toBe('/es/auth/confirm-email');
		expect(confirmationUrl.searchParams.get('token')).toBe(token);
		expect(confirmationUrl.searchParams.get('backTo')).toBe(backTo);
	});

	it('does not send an email for an unsafe return path', async () => {
		const { command, mailer, userRepository } = createCommand();
		const result = await command.execute(SendConfirmEmailAddressEmailCommandData.create({
			backTo: '//example.com',
			token,
			userId,
		}));

		expect(result.validationResult?.errorList).toBeDefined();
		expect(userRepository.findOneBy).not.toHaveBeenCalled();
		expect(mailer.sendMail).not.toHaveBeenCalled();
	});
});