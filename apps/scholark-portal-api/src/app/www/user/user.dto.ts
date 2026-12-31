import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsIn,
	IsOptional,
	IsString,
	IsUUID,
	MaxLength,
	MinLength,
} from 'class-validator';

import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../../core/feature/acquisition/model/game.payment.attempt.entity';
import { PortalListQueryDto, PortalListResponseDto } from '../portal.list.dto';

export class UserPaymentAttemptListQueryDto extends PortalListQueryDto {

	@ApiPropertyOptional({ enum: ['section'] })
	@IsOptional()
	@IsIn(['section'])
	scope?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	attemptId?: string;

}

export class UpdateProfileRequestDto {

	@ApiProperty({ maxLength: 100 })
	@IsString()
	@MaxLength(100)
	firstName!: string;

	@ApiProperty({ maxLength: 100 })
	@IsString()
	@MaxLength(100)
	lastName!: string;

}

export class ChangePasswordRequestDto {

	@ApiProperty()
	@IsString()
	currentPassword!: string;

	@ApiProperty({ minLength: 8 })
	@IsString()
	@MaxLength(128)
	@MinLength(8)
	password!: string;

}

export class GameCheckoutStatusResponseDto {

	@ApiProperty({ enum: GamePaymentAttemptStatus, enumName: 'GamePaymentAttemptStatus' })
	status!: GamePaymentAttemptStatus;

	@ApiPropertyOptional({ type: String, format: 'uri' })
	checkoutUrl?: string;

}

export class UserPaymentAttemptResponseDto {

	@ApiPropertyOptional()
	publicListing?: boolean;

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	gameTitle!: string;

	@ApiProperty({ type: Object })
	price!: { currency: string; minorUnitAmount: number };

	@ApiProperty({ enum: GamePaymentAttemptStatus, enumName: 'GamePaymentAttemptStatus' })
	status!: GamePaymentAttemptStatus;

	@ApiProperty({ type: String, format: 'date-time' })
	createdAt!: Date;

	@ApiPropertyOptional({ type: String, format: 'date-time' })
	fulfilledAt?: Date;

	@ApiProperty()
	canRevalidate!: boolean;

	static fromEntity(attempt: GamePaymentAttempt): UserPaymentAttemptResponseDto {
		return {
			canRevalidate: (attempt.status === GamePaymentAttemptStatus.PENDING
				|| attempt.status === GamePaymentAttemptStatus.RECONCILIATION_REQUIRED) && Boolean(attempt.stripeCheckoutSessionId),
			createdAt: attempt.createdAt!,
			fulfilledAt: attempt.fulfilledAt,
			gameTitle: attempt.publicListing?.gameVersion.game.title
				?? attempt.sectionGameListing?.gameVersion.game.title
				?? 'Unknown game',
			id: attempt.id!,
			price: attempt.price,
			publicListing: Boolean(attempt.publicListing),
			status: attempt.status,
		};
	}

}

export class UserPaymentAttemptListResponseDto extends PortalListResponseDto {

	@ApiPropertyOptional({ type: UserPaymentAttemptResponseDto })
	selectedAttempt?: UserPaymentAttemptResponseDto;

	@ApiProperty({ type: [UserPaymentAttemptResponseDto] })
	itemList!: UserPaymentAttemptResponseDto[];

}

export class GameLaunchResponseDto {

	@ApiProperty({ format: 'uuid' })
	licenseId!: string;

	@ApiProperty({ format: 'uri' })
	launchUrl!: string;

	@ApiProperty({ enum: ['direct', 'proxy'] })
	launchMode!: 'direct' | 'proxy';

	@ApiPropertyOptional()
	launchTicket?: string;

	@ApiProperty({ format: 'uuid' })
	gameVersionId!: string;

	@ApiPropertyOptional({ minimum: 1, maximum: 120 })
	validForSeconds?: number;

}
