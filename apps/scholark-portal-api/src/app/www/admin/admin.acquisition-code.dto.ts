import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsIn,
	IsOptional,
	IsUUID
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import {
	adminAcquisitionCodeStatuses,
	type GetAdminAcquisitionCodeListQueryData,
	GetAdminAcquisitionCodeListQueryResult,
} from '../../core/feature/admin/query/get.admin.acquisition.code.list.query';
import { AcquisitionCode } from '../../core/feature/education/model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../../core/feature/education/model/acquisition.code.redemption.entity';
import { decryptAcquisitionCode } from '../../core/feature/education/model/acquisition.code.util';
import { GameAcquisitionEvent } from '../../core/feature/game/model/game.acquisition.event.entity';
import { AdminAcquisitionEventResponseDto } from './admin.billing.dto';
import { type AdminSort, DirectorySort } from './admin.directory.sort.dto';

export class GetAdminAcquisitionCodeListQueryDto extends GetListRequestQueryParamsDto {

	@DirectorySort('acquisitionCode')
	sort?: AdminSort<'acquisitionCode'>;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional({ enum: adminAcquisitionCodeStatuses })
	@IsOptional()
	@IsIn(adminAcquisitionCodeStatuses)
	status?: typeof adminAcquisitionCodeStatuses[number];

	get adminFilterBy(): GetAdminAcquisitionCodeListQueryData['filterBy'] {
		return { ...this.filterBy, institutionId: this.institutionId, status: this.status };
	}

}

export class AdminAcquisitionCodeRedemptionResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	userName!: string;

	@ApiProperty()
	userEmail!: string;

	@ApiProperty({ format: 'uuid' })
	userId!: string;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	redeemedAt?: Date;

	static fromEntity(redemption: AcquisitionCodeRedemption): AdminAcquisitionCodeRedemptionResponseDto {
		const userName = [redemption.redeemedBy.firstName, redemption.redeemedBy.lastName].filter(Boolean).join(' ');
		return {
			id: redemption.id!,
			redeemedAt: redemption.redeemedAt,
			userEmail: redemption.redeemedBy.email,
			userId: redemption.redeemedBy.id!,
			userName: userName || redemption.redeemedBy.email,
		};
	}

}

export class AdminAcquisitionCodeListItemResponseDto {

	@ApiPropertyOptional({ format: 'uuid' })
	sectionGameListingId?: string;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	code!: string;

	@ApiProperty()
	codeSuffix!: string;

	@ApiProperty()
	fullCodeAvailable!: boolean;

	@ApiProperty()
	isEmailInvitation!: boolean;

	@ApiProperty({ enum: ['active', 'expired', 'revoked'] })
	status!: 'active' | 'expired' | 'revoked';

	@ApiProperty({ type: String, format: 'date-time' })
	expiresAt!: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	createdAt?: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	revokedAt?: Date;

	@ApiPropertyOptional()
	sectionId?: string;

	@ApiPropertyOptional()
	sectionName?: string;

	@ApiPropertyOptional()
	institutionId?: string;

	@ApiPropertyOptional()
	institutionName?: string;

	@ApiPropertyOptional()
	gameTitle?: string;

	@ApiPropertyOptional()
	publisherVersion?: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	@ApiPropertyOptional()
	language?: string;

	@ApiPropertyOptional()
	courseType?: string;

	@ApiPropertyOptional()
	designatedPayor?: string;

	@ApiPropertyOptional()
	licenseDurationDays?: number;

	@ApiPropertyOptional({ format: 'date-time', type: String })
	licenseEndAt?: Date;

	@ApiPropertyOptional({ type: Object })
	price?: { currency: string; minorUnitAmount: number };

	@ApiProperty({ type: [AdminAcquisitionCodeRedemptionResponseDto] })
	redemptionList!: AdminAcquisitionCodeRedemptionResponseDto[];

	@ApiProperty({ type: [AdminAcquisitionEventResponseDto] })
	eventList!: AdminAcquisitionEventResponseDto[];

	static fromEntity(
		code: AcquisitionCode,
		redemptionList: AcquisitionCodeRedemption[],
		eventList: GameAcquisitionEvent[] = [],
	): AdminAcquisitionCodeListItemResponseDto {
		const sectionGameListing = code.sectionGameListing;
		const gameVersion = sectionGameListing?.gameVersion;
		const fullCode = decryptAcquisitionCode(code.encryptedCode);
		const isEmailInvitation = Boolean(code.recipientEmailDigest);
		const now = new Date();
		const status = code.revokedAt ? 'revoked' : code.expiresAt <= now ? 'expired' : 'active';
		return {
			code: fullCode ?? `${isEmailInvitation ? 'Email invitation' : 'Code'} ending in ${code.codeSuffix}`,
			codeSuffix: code.codeSuffix,
			fullCodeAvailable: Boolean(fullCode),
			isEmailInvitation,
			sectionId: sectionGameListing?.section.id,
			sectionGameListingId: sectionGameListing?.id,
			sectionName: sectionGameListing?.section.name,
			createdAt: code.createdAt,
			designatedPayor: sectionGameListing?.designatedPayor,
			expiresAt: code.expiresAt,
			gameTitle: gameVersion?.game.title,
			id: code.id!,
			institutionId: sectionGameListing?.section.institution.id,
			institutionName: sectionGameListing?.section.institution.name,
			language: sectionGameListing?.language,
			licenseDurationDays: sectionGameListing?.licenseDurationDays ?? undefined,
			licenseEndAt: sectionGameListing?.licenseEndAt ?? undefined,
			courseType: sectionGameListing?.courseType,
			price: sectionGameListing?.price ?? undefined,
			publisherVersion: gameVersion?.publisherVersion,
			supportedUntil: gameVersion?.supportedUntil ?? undefined,
			redemptionList: redemptionList.map(AdminAcquisitionCodeRedemptionResponseDto.fromEntity),
			eventList: eventList.map(AdminAcquisitionEventResponseDto.fromEntity),
			revokedAt: code.revokedAt,
			status,
		};
	}

}

export class GetAdminAcquisitionCodeListResponseDto {

	@ApiProperty({ type: [AdminAcquisitionCodeListItemResponseDto] })
	acquisitionCodeList!: AdminAcquisitionCodeListItemResponseDto[];

	@ApiProperty({ minimum: 0 })
	totalItemCount!: number;

	static fromQueryResult(result: GetAdminAcquisitionCodeListQueryResult): GetAdminAcquisitionCodeListResponseDto {
		return {
			acquisitionCodeList: result.acquisitionCodeList.map((code) =>
				AdminAcquisitionCodeListItemResponseDto.fromEntity(
					code,
					result.redemptionListByCodeId.get(code.id!) ?? [],
					result.eventListByCodeId.get(code.id!) ?? [],
				),
			),
			totalItemCount: result.totalItemCount,
		};
	}

}

export class CreateAdminAcquisitionCodesResponseDto {

	@ApiProperty({ type: [String] })
	codeList!: string[];

}
