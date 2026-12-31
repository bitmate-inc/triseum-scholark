import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { IsUUID } from 'class-validator';

import gameProxyConfig from '../../../../../config/game-proxy';
import { CommandResult } from '../../../../../lib/entity/command/command.result';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { ValidationResult } from '../../../../../lib/validator/model/validation.result';
import { Validator } from '../../../infrastructure/validation/validator/validator';
import { parseBrowserRuntimeUrl } from '../model/browser.runtime.url';
import { GameLicense } from '../model/game.license.entity';
import { isGameVersionSupported } from '../model/game.version.entity';
import { GetGameAgreementQuery } from '../query/get.game.agreement.query';
import { GameLicenseRepository } from '../repository/game.license.repository';

export class CreateGameLaunchTicketCommandData extends StaticFactory {

	@IsUUID()
	userId!: string;

	@IsUUID()
	licenseId!: string;

}

export class CreateGameLaunchTicketCommandResult extends CommandResult {

	license?: GameLicense;

	requiredAgreement?: Awaited<ReturnType<GetGameAgreementQuery['requiredAgreement']>>;

	launchUrl?: string;

	launchMode?: 'direct' | 'proxy';

	launchTicket?: string;

	validForSeconds?: number;

	static unavailableFail() {
		return this.fail({
			validationResult: ValidationResult.createFromErrorMessage('Game is unavailable for launch'),
		});
	}

}

@Injectable()
export class CreateGameLaunchTicketCommand {

	constructor(
		private readonly gameLicenseRepository: GameLicenseRepository,
		private readonly jwtService: JwtService,
		private readonly validator: Validator,
		@Inject(gameProxyConfig.KEY) private readonly gameProxy: ConfigType<typeof gameProxyConfig>,
		private readonly documents: GetGameAgreementQuery,
	) {}

	async execute(data: CreateGameLaunchTicketCommandData): Promise<CreateGameLaunchTicketCommandResult> {
		const validationResult = await this.validator.validate(data);
		if (validationResult) {
			return CreateGameLaunchTicketCommandResult.fail({ validationResult });
		}

		const license = await this.gameLicenseRepository.findOwnedById(data.userId, data.licenseId);
		if (!license || !license.isActive() || !license.gameVersion.runUrl || !isGameVersionSupported(license.gameVersion)) {
			return CreateGameLaunchTicketCommandResult.unavailableFail();
		}

		const requiredAgreement = license.gameVersion.eulaRevision
			? await this.documents.requiredAgreement(data.userId, license.gameVersion.id!)
			: undefined;
		if (requiredAgreement) return Object.assign(new CreateGameLaunchTicketCommandResult(), { requiredAgreement });

		if (!this.gameProxy.enabled) {
			const launchUrl = parseBrowserRuntimeUrl(license.gameVersion.runUrl);
			if (!launchUrl) {
				return CreateGameLaunchTicketCommandResult.fail({
					validationResult: ValidationResult.createFromErrorMessage('This game needs an HTTP or HTTPS play URL'),
				});
			}
			return CreateGameLaunchTicketCommandResult.success({
				launchMode: 'direct',
				launchUrl: launchUrl.href,
				license,
			});
		}

		if (!this.gameProxy.publicOrigin) {
			return CreateGameLaunchTicketCommandResult.fail({
				validationResult: ValidationResult.createFromErrorMessage('Game launch is not configured'),
			});
		}

		const licenseTtlSeconds = Math.floor((license.endAt.getTime() - Date.now()) / 1000);
		const validForSeconds = Math.min(this.gameProxy.ticketTtlSeconds, licenseTtlSeconds);
		if (validForSeconds <= 0) {
			return CreateGameLaunchTicketCommandResult.unavailableFail();
		}

		const launchTicket = await this.jwtService.signAsync({
			gameVersionId: license.gameVersion.id!,
			licenseId: license.id!,
			purpose: 'game_launch',
			sub: data.userId,
		}, {
			audience: 'scholark-game-launch',
			expiresIn: validForSeconds,
			issuer: 'scholark-portal-api',
			jwtid: randomUUID(),
		});
		const launchUrl = new URL('/api/v1/game/launch/exchange', this.gameProxy.publicOrigin);

		return CreateGameLaunchTicketCommandResult.success({
			launchMode: 'proxy',
			launchTicket,
			launchUrl: launchUrl.toString(),
			license,
			validForSeconds,
		});
	}

}