import { Injectable } from '@nestjs/common';
import {
	IsNotEmpty,
	IsString,
	Length,
} from 'class-validator';

import { MikroOrmUnitOfWork } from '../../../../../../lib/database/mikro.orm.unit.of.work';
import { CommandResult } from '../../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../../lib/factory/static.factory';
import { BCryptPasswordEncoder } from '../../../../../../lib/security/encoder/bcrypt.password-encoder';
import { Validator } from '../../../../infrastructure/validation/validator/validator';
import { User } from '../../../user/model/user.entity';
import { UserEntityRepository } from '../../../user/repository/user.entity.repository';
import { hashAccountAuthToken } from '../../auth/token/account.auth-token.hash';
import { AccountAuthTokenType } from '../../model/account.auth-token.entity';
import { AccountIdentityProvider } from '../../model/account.identity.entity';
import { AccountAuthTokenRepository } from '../../repository/account.auth-token.repository';
import { AccountIdentityRepository } from '../../repository/account.identity.repository';

export class UpdatePasswordCommandData extends StaticFactory {

	@IsString()
	@IsNotEmpty()
	passwordResetToken!: string;

	@IsString()
	@Length(8, 128)
	@IsNotEmpty()
	plainPassword!: string;

}

export class UpdatePasswordCommandResult extends CommandResult {

	user?: User;

}

@Injectable()
export class UpdatePasswordCommand {

	constructor(
		private readonly validator: Validator,
		private readonly accountIdentityRepository: AccountIdentityRepository,
		private readonly accountAuthTokenRepository: AccountAuthTokenRepository,
		private readonly passwordEncoder: BCryptPasswordEncoder,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly userRepository: UserEntityRepository,
	) {
	}

	async execute(data: UpdatePasswordCommandData): Promise<UpdatePasswordCommandResult> {
		const validationResult = await this.validator.validate(data);

		if (!!validationResult) {
			return UpdatePasswordCommandResult.fail({ validationResult });
		}

		const token = await this.accountAuthTokenRepository.findActiveTokenByValue({
			type: AccountAuthTokenType.PASSWORD_RESET,
			valueHash: hashAccountAuthToken(data.passwordResetToken),
		});

		if (!token) {
			return UpdatePasswordCommandResult.fail({ isNotFound: true });
		}

		const passwordHash = await this.passwordEncoder.encode(data.plainPassword);
		const { user } = token;
		const updated = await this.unitOfWork.transactional(async () => {
			const identity = await this.accountIdentityRepository.findByUserAndProvider({
				provider: AccountIdentityProvider.LOCAL,
				userId: user.id!,
			});
			if (!identity || !await this.accountAuthTokenRepository.consumeActiveToken(token.id!)) {
				return false;
			}

			identity.setPasswordHash(passwordHash);
			await this.accountIdentityRepository.save(identity);
			await this.userRepository.incrementCredentialVersion(user.id!);
			return true;
		});
		if (!updated) {
			return UpdatePasswordCommandResult.fail({ isNotFound: true });
		}

		return UpdatePasswordCommandResult.success({ user });
	}

}
