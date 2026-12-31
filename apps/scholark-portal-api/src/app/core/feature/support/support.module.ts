import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { AddSupportTicketMessageCommand } from './command/add.support.ticket.message.command';
import { ChangeSupportTicketStatusCommand } from './command/change.support.ticket.status.command';
import { ChangeSupportTicketUrgencyCommand } from './command/change.support.ticket.urgency.command';
import { CreateSupportTicketCommand } from './command/create.support.ticket.command';
import { SupportMessage } from './model/support.message.entity';
import { SupportTicket } from './model/support.ticket.entity';
import { SupportTicketEvent } from './model/support.ticket.event.entity';
import { GetSupportTicketListQuery } from './query/get.support.ticket.list.query';
import { GetSupportTicketQuery } from './query/get.support.ticket.query';
import { SupportMessageRepository } from './repository/support.message.repository';
import { SupportTicketEventRepository } from './repository/support.ticket.event.repository';
import { SupportTicketRepository } from './repository/support.ticket.repository';

@Module({
	exports: [
		AddSupportTicketMessageCommand,
		ChangeSupportTicketStatusCommand,
		ChangeSupportTicketUrgencyCommand,
		CreateSupportTicketCommand,
		GetSupportTicketListQuery,
		GetSupportTicketQuery,
		SupportMessageRepository,
		SupportTicketEventRepository,
		SupportTicketRepository,
		MikroOrmModule,
	],
	imports: [EducationModule, GameModule, MikroOrmModule.forFeature([SupportTicket, SupportMessage, SupportTicketEvent])],
	providers: [
		AddSupportTicketMessageCommand,
		ChangeSupportTicketStatusCommand,
		ChangeSupportTicketUrgencyCommand,
		CreateSupportTicketCommand,
		GetSupportTicketListQuery,
		GetSupportTicketQuery,
		SupportMessageRepository,
		SupportTicketEventRepository,
		SupportTicketRepository,
	],
})
export class SupportModule {}