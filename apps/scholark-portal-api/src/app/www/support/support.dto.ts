import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
	IsEnum,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	IsUUID,
	Max,
	MaxLength,
	Min,
	MinLength,
} from 'class-validator';

import { SupportMessage, SupportMessageVisibility } from '../../core/feature/support/model/support.message.entity';
import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../../core/feature/support/model/support.ticket.entity';
import { SupportTicketEvent } from '../../core/feature/support/model/support.ticket.event.entity';
import { SupportTicketDetail } from '../../core/feature/support/query/get.support.ticket.query';

export class CreateSupportTicketRequestDto {

	@ApiProperty({ enum: SupportTicketCategory, enumName: 'SupportTicketCategory' })
	@IsEnum(SupportTicketCategory)
	category!: SupportTicketCategory;

	@ApiPropertyOptional({ maxLength: 150 })
	@IsOptional()
	@IsString()
	@MaxLength(150)
	subject?: string;

	@ApiProperty({ maxLength: 5000, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(5000)
	message!: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	institutionId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	courseId?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	@IsOptional()
	@IsUUID()
	gameVersionId?: string;

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	requestedInstitutionName?: string;

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	requestedCourseName?: string;

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	instructorName?: string;

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	requestedSectionName?: string;

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	requestedGameTitle?: string;

}

export class CreateSupportTicketMessageRequestDto {

	@ApiProperty({ maxLength: 5000, minLength: 1 })
	@IsString()
	@MinLength(1)
	@MaxLength(5000)
	body!: string;

}

export class CreateAdminSupportTicketMessageRequestDto extends CreateSupportTicketMessageRequestDto {

	@ApiPropertyOptional({ enum: SupportMessageVisibility, enumName: 'SupportMessageVisibility' })
	@IsOptional()
	@IsEnum(SupportMessageVisibility)
	visibility?: SupportMessageVisibility;

}

export class UpdateSupportTicketStatusRequestDto {

	@ApiProperty({ enum: SupportTicketStatus, enumName: 'SupportTicketStatus' })
	@IsEnum(SupportTicketStatus)
	status!: SupportTicketStatus;

}

export class UpdateSupportTicketUrgencyRequestDto {

	@ApiProperty({ enum: SupportTicketUrgency, enumName: 'SupportTicketUrgency' })
	@IsEnum(SupportTicketUrgency)
	urgency!: SupportTicketUrgency;

}

import { type TicketSort, ticketSorts } from '../../core/feature/support/repository/support.ticket.repository';

export class AdminSupportTicketListQueryDto {

	@ApiPropertyOptional({ enum: [...ticketSorts] })
	@IsOptional()
	@IsIn(ticketSorts)
	sort?: TicketSort;

	@ApiPropertyOptional({ enum: ['needs-reply', 'urgent'] })
	@IsOptional()
	@IsIn(['needs-reply', 'urgent'])
	queue?: 'needs-reply' | 'urgent';

	@ApiPropertyOptional({ maxLength: 200 })
	@IsOptional()
	@IsString()
	@MaxLength(200)
	q?: string;

	@ApiPropertyOptional({ enum: SupportTicketCategory, enumName: 'SupportTicketCategory' })
	@IsOptional()
	@IsEnum(SupportTicketCategory)
	category?: SupportTicketCategory;

	@ApiPropertyOptional({ enum: SupportTicketStatus, enumName: 'SupportTicketStatus' })
	@IsOptional()
	@IsEnum(SupportTicketStatus)
	status?: SupportTicketStatus;

	@ApiPropertyOptional({ enum: SupportTicketUrgency, enumName: 'SupportTicketUrgency' })
	@IsOptional()
	@IsEnum(SupportTicketUrgency)
	urgency?: SupportTicketUrgency;

	@ApiPropertyOptional({ default: 50, maximum: 100, minimum: 1 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100)
	limit?: number;

	@ApiPropertyOptional({ default: 0, minimum: 0 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	offset?: number;

}

export class UserSupportTicketListQueryDto {

	@ApiPropertyOptional({ default: 20, maximum: 50, minimum: 1 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(50)
	limit?: number;

	@ApiPropertyOptional({ default: 0, minimum: 0 })
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(0)
	offset?: number;

}

export class SupportRequesterResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ format: 'email' })
	email!: string;

	@ApiPropertyOptional()
	name?: string;

	static fromEntity(user: SupportTicket['requester']): SupportRequesterResponseDto {
		const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
		return { email: user.email, id: user.id!, name: name || undefined };
	}

}

export class SupportMessageResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty()
	authorName!: string;

	@ApiProperty({ enum: SupportMessageVisibility, enumName: 'SupportMessageVisibility' })
	visibility!: SupportMessageVisibility;

	@ApiProperty()
	body!: string;

	@ApiProperty({ type: String, format: 'date-time' })
	createdAt!: Date;

	static fromEntity(message: SupportMessage): SupportMessageResponseDto {
		const name = [message.author.firstName, message.author.lastName].filter(Boolean).join(' ');
		return {
			authorName: name || message.author.email,
			body: message.body,
			createdAt: message.createdAt!,
			id: message.id!,
			visibility: message.visibility,
		};
	}

}

export class SupportTicketEventResponseDto {

	@ApiProperty()
	eventType!: string;

	@ApiPropertyOptional()
	previousValue?: string;

	@ApiProperty()
	newValue!: string;

	@ApiProperty()
	actorName!: string;

	@ApiProperty({ type: String, format: 'date-time' })
	createdAt!: Date;

	static fromEntity(event: SupportTicketEvent): SupportTicketEventResponseDto {
		const name = [event.actor.firstName, event.actor.lastName].filter(Boolean).join(' ');
		return {
			actorName: name || event.actor.email,
			createdAt: event.createdAt!,
			eventType: event.eventType,
			newValue: event.newValue,
			previousValue: event.previousValue,
		};
	}

}

export class SupportTicketListItemResponseDto {

	@ApiProperty({ format: 'uuid' })
	id!: string;

	@ApiProperty({ enum: SupportTicketCategory, enumName: 'SupportTicketCategory' })
	category!: SupportTicketCategory;

	@ApiProperty({ enum: SupportTicketStatus, enumName: 'SupportTicketStatus' })
	status!: SupportTicketStatus;

	@ApiPropertyOptional({ enum: SupportTicketUrgency, enumName: 'SupportTicketUrgency' })
	urgency?: SupportTicketUrgency;

	@ApiProperty()
	subject!: string;

	@ApiPropertyOptional()
	institutionName?: string;

	@ApiPropertyOptional()
	courseName?: string;

	@ApiPropertyOptional()
	gameTitle?: string;

	@ApiPropertyOptional({ format: 'uuid' })
	gameId?: string;

	@ApiPropertyOptional({ type: SupportRequesterResponseDto })
	requester?: SupportRequesterResponseDto;

	@ApiProperty({ type: String, format: 'date-time' })
	lastActivityAt!: Date;

	static fromEntity(ticket: SupportTicket, includeAdminDetails: boolean): SupportTicketListItemResponseDto {
		return {
			category: ticket.category,
			courseName: ticket.course?.name ?? ticket.courseNameSnapshot ?? ticket.requestedCourseName,
			gameTitle: ticket.gameVersion?.game.title ?? ticket.gameTitleSnapshot ?? ticket.requestedGameTitle,
			institutionName: ticket.institution?.name ?? ticket.institutionNameSnapshot ?? ticket.requestedInstitutionName,
			lastActivityAt: ticket.lastActivityAt!,
			...(includeAdminDetails ? { gameId: ticket.gameVersion?.game.id, requester: SupportRequesterResponseDto.fromEntity(ticket.requester), urgency: ticket.urgency } : {}),
			status: ticket.status,
			subject: ticket.subject,
			id: ticket.id!,
		};
	}

}

export class SupportTicketListResponseDto {

	@ApiProperty({ type: [SupportTicketListItemResponseDto] })
	itemList!: SupportTicketListItemResponseDto[];

	@ApiProperty()
	total!: number;

	static fromEntities(
		ticketList: SupportTicket[],
		includeAdminDetails: boolean,
		total: number,
	): SupportTicketListResponseDto {
		return {
			itemList: ticketList.map((ticket) => SupportTicketListItemResponseDto.fromEntity(ticket, includeAdminDetails)),
			total,
		};
	}

}

export class SupportTicketDetailResponseDto extends SupportTicketListItemResponseDto {

	@ApiProperty({ type: [SupportMessageResponseDto] })
	messageList!: SupportMessageResponseDto[];

	@ApiPropertyOptional({ type: [SupportTicketEventResponseDto] })
	eventList?: SupportTicketEventResponseDto[];

	@ApiPropertyOptional()
	instructorName?: string;

	@ApiPropertyOptional()
	requestedSectionName?: string;

	@ApiPropertyOptional()
	gameVersion?: string;

	@ApiPropertyOptional({ format: 'date' })
	supportedUntil?: string;

	static fromDetail(detail: SupportTicketDetail, includeAdminDetails: boolean): SupportTicketDetailResponseDto {
		const ticket = detail.ticket;
		return {
			...SupportTicketListItemResponseDto.fromEntity(ticket, includeAdminDetails),
			...(includeAdminDetails ? { eventList: detail.eventList.map(SupportTicketEventResponseDto.fromEntity) } : {}),
			gameVersion: ticket.gameVersion?.publisherVersion ?? ticket.gameVersionSnapshot,
			supportedUntil: ticket.gameVersion?.supportedUntil ?? undefined,
			instructorName: ticket.instructorName,
			messageList: detail.messageList.map(SupportMessageResponseDto.fromEntity),
			requestedSectionName: ticket.requestedSectionName,
		};
	}

}