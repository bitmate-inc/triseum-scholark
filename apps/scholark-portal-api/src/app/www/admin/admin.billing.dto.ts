import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEnum,
	IsIn,
	IsOptional,
	IsUUID
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import { GameAcquisition, GameAcquisitionMechanism } from '../../core/feature/acquisition/model/game.acquisition.entity';
import { GameAcquisitionEvent } from '../../core/feature/acquisition/model/game.acquisition.event.entity';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../../core/feature/acquisition/model/game.payment.attempt.entity';
import type { AdminLicenseStatus } from '../../core/feature/admin/query/get.admin.billing.query';
import { parseBrowserRuntimeUrl } from '../../core/feature/game/model/browser.runtime.url';
import { GameLicense } from '../../core/feature/game/model/game.license.entity';
import { isGameVersionSupported } from '../../core/feature/game/model/game.version.entity';
import { type AdminSort, DirectorySort } from './admin.directory.sort.dto';

export class GetAdminAcquisitionListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('acquisition')
	sort?: AdminSort<'acquisition'>;

	@ApiPropertyOptional({ enum: GameAcquisitionMechanism, enumName: 'GameAcquisitionMechanism' })
	@IsOptional()
	@IsEnum(GameAcquisitionMechanism)
	mechanism?: GameAcquisitionMechanism;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	userId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	gameId?: string;

}

export class GetAdminPaymentAttemptListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('paymentAttempt')
	sort?: AdminSort<'paymentAttempt'>;

	@ApiPropertyOptional({ enum: GamePaymentAttemptStatus, enumName: 'GamePaymentAttemptStatus' })
	@IsOptional()
	@IsEnum(GamePaymentAttemptStatus)
	status?: GamePaymentAttemptStatus;

}

export class GetAdminLicenseListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('license')
	sort?: AdminSort<'license'>;

	@ApiPropertyOptional({ enum: ['active', 'scheduled', 'expired'] })
	@IsOptional()
	@IsIn(['active', 'scheduled', 'expired'])
	status?: AdminLicenseStatus;

}

class BillingListItemResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	userEmail!: string;

	@ApiProperty()
	userName!: string;

	@ApiProperty()
	gameTitle!: string;

}

export class AdminAcquisitionListItemResponseDto extends BillingListItemResponseDto {

	@ApiProperty({ type: Object })
	price!: { currency: string; minorUnitAmount: number };

	@ApiProperty({ enum: GameAcquisitionMechanism, enumName: 'GameAcquisitionMechanism' })
	mechanism!: GameAcquisitionMechanism;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	createdAt?: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	licenseStartAt?: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	licenseEndAt?: Date;

	@ApiPropertyOptional()
	publisherVersion?: string;

	@ApiPropertyOptional()
	sectionGameListingId?: string;

	@ApiPropertyOptional()
	sectionName?: string;

	@ApiPropertyOptional()
	institutionName?: string;

	@ApiPropertyOptional()
	launchBlocker?: string;

	static fromEntity(acquisition: GameAcquisition): AdminAcquisitionListItemResponseDto {
		const userName = [acquisition.user.firstName, acquisition.user.lastName].filter(Boolean).join(' ');
		const { gameVersion, sectionGameListing } = acquisition.license;
		const launchBlocker = !gameVersion.runUrl ? 'Browser runtime missing'
			: !parseBrowserRuntimeUrl(gameVersion.runUrl) ? 'Browser runtime URL is invalid'
				: !isGameVersionSupported(gameVersion) ? 'Version support ended' : undefined;
		return {
			publisherVersion: gameVersion.publisherVersion,
			sectionGameListingId: sectionGameListing?.id,
			sectionName: sectionGameListing?.section.name,
			institutionName: sectionGameListing?.section.institution.name,
			launchBlocker,
			createdAt: acquisition.createdAt,
			gameTitle: acquisition.license.gameVersion.game.title,
			id: acquisition.id!,
			licenseEndAt: acquisition.license.endAt,
			licenseStartAt: acquisition.license.startAt,
			mechanism: acquisition.mechanism,
			price: acquisition.price,
			userEmail: acquisition.user.email,
			userName: userName || acquisition.user.email,
		};
	}

}

export class GetAdminAcquisitionListResponseDto {

	@ApiProperty({ type: [AdminAcquisitionListItemResponseDto] })
	acquisitionList!: AdminAcquisitionListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: { acquisitionList: GameAcquisition[]; totalItemCount: number }): GetAdminAcquisitionListResponseDto {
		return { acquisitionList: result.acquisitionList.map(AdminAcquisitionListItemResponseDto.fromEntity), totalItemCount: result.totalItemCount };
	}

}

export class AdminAcquisitionEventResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	eventType!: string;

	@ApiProperty()
	actorType!: string;

	@ApiPropertyOptional()
	actorName?: string;

	@ApiPropertyOptional()
	reason?: string;

	@ApiPropertyOptional()
	providerReference?: string;

	@ApiPropertyOptional()
	correlationId?: string;

	@ApiPropertyOptional({ type: Object })
	metadata?: Record<string, unknown>;

	@ApiProperty({ type: String, format: 'date-time' })
	createdAt!: Date;

	static fromEntity(event: GameAcquisitionEvent): AdminAcquisitionEventResponseDto {
		const actorName = event.actorUser
			? [event.actorUser.firstName, event.actorUser.lastName].filter(Boolean).join(' ')
			: undefined;
		return {
			actorName: actorName || event.actorUser?.email,
			actorType: event.actorType,
			correlationId: event.correlationId,
			createdAt: event.createdAt!,
			eventType: event.eventType,
			id: event.id!,
			metadata: event.metadata,
			providerReference: event.providerReference,
			reason: event.reason,
		};
	}

}

export class GetAdminAcquisitionDetailResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	mechanism!: GameAcquisitionMechanism;

	@ApiProperty({ type: Object })
	price!: { currency: string; minorUnitAmount: number };

	@ApiProperty()
	userName!: string;

	@ApiProperty()
	userEmail!: string;

	@ApiProperty({ format: 'uuid' })
	userId!: string;

	@ApiPropertyOptional({ format: 'uuid' })
	sectionGameListingId?: string;

	@ApiProperty({ format: 'uuid' })
	gameId!: string;

	@ApiPropertyOptional({ format: 'uuid' })
	publicListingId?: string;



	@ApiProperty()
	gameTitle!: string;

	@ApiPropertyOptional()
	publisherVersion?: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	@ApiPropertyOptional()
	language?: string;

	@ApiPropertyOptional()
	courseType?: string;

	@ApiPropertyOptional()
	sectionName?: string;

	@ApiPropertyOptional()
	institutionName?: string;

	@ApiProperty({ type: Object })
	license!: { id: string; startAt: Date; endAt: Date; status: AdminLicenseStatus };

	@ApiPropertyOptional({ type: Object })
	paymentAttempt?: {
		id: string;
		status: GamePaymentAttemptStatus;
		stripeCheckoutSessionId?: string;
		stripePaymentIntentId?: string;
		fulfilledAt?: Date;
	};

	@ApiPropertyOptional({ type: Object })
	codeRedemption?: { id: string; codeId: string; codeMask: string; redeemedAt?: Date; expiresAt: Date };

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	createdAt?: Date;

	@ApiProperty({ type: [AdminAcquisitionEventResponseDto] })
	eventList!: AdminAcquisitionEventResponseDto[];

	static fromQueryResult(
		acquisition: GameAcquisition,
		eventList: GameAcquisitionEvent[],
	): GetAdminAcquisitionDetailResponseDto {
		const userName = [acquisition.user.firstName, acquisition.user.lastName].filter(Boolean).join(' ');
		const gameVersion = acquisition.license.gameVersion;
		const now = new Date();
		const license = acquisition.license;
		const codeRedemption = acquisition.codeRedemption;
		return {
			sectionName: license.sectionGameListing?.section.name,
			sectionGameListingId: acquisition.sectionGameListing?.id ?? license.sectionGameListing?.id,
			gameId: gameVersion.game.id!,
			publicListingId: acquisition.publicListing?.id ?? acquisition.paymentAttempt?.publicListing?.id,
			codeRedemption: codeRedemption && {
				codeId: codeRedemption.acquisitionCode.id!,
				codeMask: `******-******-**${codeRedemption.acquisitionCode.codeSuffix}`,
				expiresAt: codeRedemption.acquisitionCode.expiresAt,
				id: codeRedemption.id!,
				redeemedAt: codeRedemption.redeemedAt,
			},
			createdAt: acquisition.createdAt,
			eventList: eventList.map(AdminAcquisitionEventResponseDto.fromEntity),
			gameTitle: gameVersion.game.title,
			id: acquisition.id!,
			institutionName: license.sectionGameListing?.section.institution.name,
			language: license.language,
			license: {
				endAt: license.endAt,
				id: license.id!,
				startAt: license.startAt,
				status: license.startAt > now ? 'scheduled' : license.endAt <= now ? 'expired' : 'active',
			},
			mechanism: acquisition.mechanism,
			courseType: license.courseType,
			paymentAttempt: acquisition.paymentAttempt && {
				fulfilledAt: acquisition.paymentAttempt.fulfilledAt,
				id: acquisition.paymentAttempt.id!,
				status: acquisition.paymentAttempt.status,
				stripeCheckoutSessionId: acquisition.paymentAttempt.stripeCheckoutSessionId,
				stripePaymentIntentId: acquisition.paymentAttempt.stripePaymentIntentId,
			},
			price: acquisition.price,
			publisherVersion: gameVersion.publisherVersion,
			supportedUntil: gameVersion.supportedUntil ?? undefined,
			userEmail: acquisition.user.email,
			userId: acquisition.user.id!,
			userName: userName || acquisition.user.email,
		};
	}

}

export class AdminPaymentAttemptListItemResponseDto extends BillingListItemResponseDto {

	@ApiPropertyOptional({ format: 'uuid' })
	acquisitionId?: string;

	@ApiProperty({ type: Object })
	price!: { currency: string; minorUnitAmount: number };

	@ApiProperty({ enum: GamePaymentAttemptStatus, enumName: 'GamePaymentAttemptStatus' })
	status!: GamePaymentAttemptStatus;

	@ApiPropertyOptional()
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	createdAt?: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	fulfilledAt?: Date;

	static fromEntity(attempt: GamePaymentAttempt, acquisitionId?: string): AdminPaymentAttemptListItemResponseDto {
		const userName = [attempt.user.firstName, attempt.user.lastName].filter(Boolean).join(' ');
		const gameTitle = attempt.publicListing?.gameVersion.game.title
			?? attempt.sectionGameListing?.gameVersion.game.title
			?? 'Unknown game';
		return {
			acquisitionId,
			createdAt: attempt.createdAt,
			fulfilledAt: attempt.fulfilledAt,
			gameTitle,
			id: attempt.id!,
			licenseDurationDays: attempt.licenseDurationDays ?? undefined,
			licenseEndAt: attempt.licenseEndAt ?? undefined,
			price: attempt.price,
			status: attempt.status,
			userEmail: attempt.user.email,
			userName: userName || attempt.user.email,
		};
	}

}

export class AdminPaymentAttemptDetailResponseDto extends AdminPaymentAttemptListItemResponseDto {

	@ApiPropertyOptional()
	fulfillmentFailureMessage?: string;

	@ApiProperty()
	userId!: string;

	@ApiPropertyOptional()
	sectionGameListingId?: string;

	@ApiPropertyOptional()
	publicListingId?: string;

	@ApiPropertyOptional()
	gameId?: string;

	@ApiPropertyOptional()
	stripeCheckoutSessionId?: string;

	@ApiPropertyOptional()
	stripePaymentIntentId?: string;

	static fromAttempt(attempt: GamePaymentAttempt, acquisitionId?: string): AdminPaymentAttemptDetailResponseDto {
		return {
			...AdminPaymentAttemptListItemResponseDto.fromEntity(attempt, acquisitionId),
			fulfillmentFailureMessage: attempt.fulfillmentFailureMessage ?? undefined,
			userId: attempt.user.id!,
			sectionGameListingId: attempt.sectionGameListing?.id,
			publicListingId: attempt.publicListing?.id,
			gameId: (attempt.publicListing ?? attempt.sectionGameListing)?.gameVersion.game.id,
			stripeCheckoutSessionId: attempt.stripeCheckoutSessionId,
			stripePaymentIntentId: attempt.stripePaymentIntentId,
		};
	}

}

export class GetAdminPaymentAttemptListResponseDto {

	@ApiProperty({ type: [AdminPaymentAttemptListItemResponseDto] })
	paymentAttemptList!: AdminPaymentAttemptListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: { paymentAttemptList: GamePaymentAttempt[]; acquisitionByAttemptId: Map<string, string>; totalItemCount: number }): GetAdminPaymentAttemptListResponseDto {
		return { paymentAttemptList: result.paymentAttemptList.map((attempt) => AdminPaymentAttemptListItemResponseDto.fromEntity(attempt, result.acquisitionByAttemptId.get(attempt.id!))), totalItemCount: result.totalItemCount };
	}

}

export class AdminLicenseListItemResponseDto extends BillingListItemResponseDto {

	@ApiProperty({ type: String, format: 'date-time' })
	startAt!: Date;

	@ApiProperty({ type: String, format: 'date-time' })
	endAt!: Date;

	@ApiProperty({ enum: ['active', 'scheduled', 'expired'] })
	status!: AdminLicenseStatus;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	createdAt?: Date;

	static fromEntity(license: GameLicense): AdminLicenseListItemResponseDto {
		const userName = [license.user.firstName, license.user.lastName].filter(Boolean).join(' ');
		const now = new Date();
		const status: AdminLicenseStatus = license.startAt > now ? 'scheduled' : license.endAt <= now ? 'expired' : 'active';
		return {
			createdAt: license.createdAt,
			endAt: license.endAt,
			gameTitle: license.gameVersion.game.title,
			id: license.id!,
			startAt: license.startAt,
			status,
			userEmail: license.user.email,
			userName: userName || license.user.email,
		};
	}

}

export class GetAdminLicenseListResponseDto {

	@ApiProperty({ type: [AdminLicenseListItemResponseDto] })
	licenseList!: AdminLicenseListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: { licenseList: GameLicense[]; totalItemCount: number }): GetAdminLicenseListResponseDto {
		return { licenseList: result.licenseList.map(AdminLicenseListItemResponseDto.fromEntity), totalItemCount: result.totalItemCount };
	}

}
