import {
	Inject,
	Injectable,
	NotFoundException,
	UnauthorizedException
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { RedisClientType } from '@redis/client';

import authConfig from '../../../config/auth';
import gameProxyConfig from '../../../config/game-proxy';
import { GameLicense } from '../../core/feature/game/model/game.license.entity';
import { isGameVersionSupported } from '../../core/feature/game/model/game.version.entity';
import { GetGameAgreementQuery } from '../../core/feature/game/query/get.game.agreement.query';
import { GameLicenseRepository } from '../../core/feature/game/repository/game.license.repository';
import { GameVersionRepository } from '../../core/feature/game/repository/game.version.repository';
import { RedisClient } from '../../core/infrastructure/redis/redis.module';

const launchAudience = 'scholark-game-launch';
const gameAudience = 'scholark-game-api';
const tokenIssuer = 'scholark-portal-api';

export type GameSessionClaims = {
	gameVersionId: string;
	licenseId: string;
	purpose: 'game_session';
	runtimeRevision?: number;
	sub: string;
};

type GameLaunchTicketClaims = {
	gameVersionId: string;
	licenseId: string;
	purpose: 'game_launch';
	sub: string;
	exp?: number;
	iss?: string;
	aud?: string | string[];
	jti?: string;
};

export type GameContentLicense = Pick<GameLicense, 'id' | 'isActive'> & {
	gameVersion: Pick<GameLicense['gameVersion'], 'id' | 'runUrl' | 'publisherVersion' | 'supportedUntil' | 'editRevision' | 'progressStructure'>;
};

@Injectable()
export class GameLaunchSessionService {

	constructor(
		private readonly jwtService: JwtService,
		private readonly gameLicenseRepository: GameLicenseRepository,
		@Inject(gameProxyConfig.KEY) private readonly gameProxy: ConfigType<typeof gameProxyConfig>,
		@Inject(authConfig.KEY) private readonly auth: ConfigType<typeof authConfig>,
		@Inject(RedisClient()) private readonly redisClient: RedisClientType,
		private readonly documents: GetGameAgreementQuery,
		private readonly gameVersionRepository: GameVersionRepository,
	) {}

	async exchangeLaunchTicket(launchTicket: string): Promise<{ license: GameLicense; sessionToken: string; sessionTtlSeconds: number }> {
		this.assertProxyEnabled();
		let ticket: GameLaunchTicketClaims;
		try {
			ticket = await this.jwtService.verifyAsync<GameLaunchTicketClaims>(launchTicket, {
				audience: launchAudience,
				issuer: tokenIssuer,
				secret: this.auth.jwt.secret,
			});
		} catch {
			throw new UnauthorizedException('Invalid game launch ticket');
		}

		if (ticket.purpose !== 'game_launch' || !ticket.sub || !ticket.licenseId || !ticket.gameVersionId || !ticket.jti || !ticket.exp) {
			throw new UnauthorizedException('Invalid game launch ticket');
		}

		const license = await this.gameLicenseRepository.findOwnedById(ticket.sub, ticket.licenseId);
		if (!this.isMatchingActiveLicense(license, ticket)) {
			throw new UnauthorizedException('Game license is unavailable');
		}

		if (license!.gameVersion.eulaRevision && await this.documents.requiredAgreement(ticket.sub, ticket.gameVersionId)) {
			throw new UnauthorizedException('The assigned game agreement must be accepted');
		}

		const remainingTicketTtl = Math.floor(ticket.exp - Date.now() / 1000);
		if (remainingTicketTtl <= 0) {
			throw new UnauthorizedException('Game launch ticket has expired');
		}

		const consumeResult = await this.redisClient.set(
			`scholark:game:launch-ticket:${ticket.jti}`,
			'consumed',
			{
				condition: 'NX',
				expiration: { type: 'EX', value: remainingTicketTtl },
			},
		);
		if (consumeResult !== 'OK') {
			throw new UnauthorizedException('Game launch ticket has already been used');
		}

		const now = Date.now();
		const licenseTtl = Math.floor((license!.endAt.getTime() - now) / 1000);
		const sessionTtlSeconds = Math.min(this.gameProxy.sessionTtlSeconds, licenseTtl);
		if (sessionTtlSeconds <= 0) {
			throw new UnauthorizedException('Game license is unavailable');
		}

		const sessionToken = await this.jwtService.signAsync({
			gameVersionId: ticket.gameVersionId,
			licenseId: ticket.licenseId,
			purpose: 'game_session',
			runtimeRevision: license!.gameVersion.editRevision,
			sub: ticket.sub,
		}, {
			audience: gameAudience,
			expiresIn: sessionTtlSeconds,
			issuer: tokenIssuer,
			secret: this.auth.jwt.secret,
		});

		return { license: license!, sessionToken, sessionTtlSeconds };
	}

	authorizeGameSession(cookieHeader?: string, forContent?: false): Promise<GameLicense>;
	authorizeGameSession(cookieHeader: string | undefined, forContent: true): Promise<GameContentLicense>;
	async authorizeGameSession(cookieHeader?: string, forContent = false): Promise<GameContentLicense> {
		this.assertProxyEnabled();
		const token = readCookie(cookieHeader, this.gameProxy.cookieName);
		if (!token) {
			throw new UnauthorizedException('Game session is required');
		}

		let session: GameSessionClaims;
		try {
			session = await this.jwtService.verifyAsync<GameSessionClaims>(token, {
				audience: gameAudience,
				issuer: tokenIssuer,
				secret: this.auth.jwt.secret,
			});
		} catch {
			throw new UnauthorizedException('Game session is invalid or expired');
		}

		if (session.purpose !== 'game_session' || !session.sub || !session.licenseId || !session.gameVersionId) {
			throw new UnauthorizedException('Game session is invalid');
		}

		const license = forContent
			? await this.gameLicenseRepository.findOwnedForContent(session.sub, session.licenseId)
			: await this.gameLicenseRepository.findOwnedById(session.sub, session.licenseId);
		if (!this.isMatchingActiveLicense(license, session)) {
			throw new UnauthorizedException('Game license is unavailable');
		}

		const revision = session.runtimeRevision ?? 0;
		if (revision === (license!.gameVersion.editRevision ?? 0)) return license!;
		const runtime = await this.gameVersionRepository.findRuntimeRevision(session.gameVersionId, revision);
		if (runtime?.runUrl) {
			// Return a request-local view without dirtying the managed version entity.
			const version = Object.assign(Object.create(license!.gameVersion), {
				runUrl: runtime.runUrl, progressStructure: runtime.progressStructure,
				publisherVersion: runtime.publisherVersion ?? license!.gameVersion.publisherVersion,
			});
			return Object.assign(Object.create(license!), { gameVersion: version });
		}
		throw new UnauthorizedException('Game session runtime is unavailable');
	}

	getLicensedUpstream(license: GameContentLicense): URL {
		const runtimeUrl = license.gameVersion.runUrl;
		if (!runtimeUrl) throw new UnauthorizedException('Game runtime is unavailable');
		const upstream = new URL(runtimeUrl);
		if (upstream.username || upstream.password || upstream.hash) {
			throw new UnauthorizedException('Game upstream URL is invalid');
		}
		if (upstream.protocol === 'http:' && !this.gameProxy.allowHttpUpstream) {
			throw new UnauthorizedException('HTTP game upstreams are disabled');
		}

		return upstream;
	}

	get gameSessionCookieName(): string {
		return this.gameProxy.cookieName;
	}

	private assertProxyEnabled(): void {
		if (!this.gameProxy.enabled) throw new NotFoundException('The game proxy is disabled');
	}

	private isMatchingActiveLicense(
		license: GameContentLicense | undefined,
		claims: Pick<GameSessionClaims, 'gameVersionId'> & { licenseId: string },
	): license is GameContentLicense {
		return Boolean(
			license
				&& license.id === claims.licenseId
				&& license.isActive()
				&& license.gameVersion.runUrl
				&& license.gameVersion.id === claims.gameVersionId
				&& isGameVersionSupported(license.gameVersion),
		);
	}

}

function readCookie(cookieHeader: string | undefined, cookieName: string): string | undefined {
	if (!cookieHeader) {
		return undefined;
	}

	for (const cookie of cookieHeader.split(';')) {
		const separatorIndex = cookie.indexOf('=');
		if (separatorIndex < 0 || cookie.slice(0, separatorIndex).trim() !== cookieName) {
			continue;
		}

		try {
			return decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
		} catch {
			return undefined;
		}
	}

	return undefined;
}