import {
	Entity,
	Enum,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { User } from '../../user/model/user.entity';
import { SupportTicket } from './support.ticket.entity';

export enum SupportTicketEventType {
	CREATED = 'created',
	STATUS_CHANGED = 'status_changed',
	URGENCY_CHANGED = 'urgency_changed',
}

@Entity({ tableName: 'support_ticket_event' })
export class SupportTicketEvent {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => SupportTicket, { deleteRule: 'restrict' })
	ticket!: SupportTicket;

	@ManyToOne(() => User, { deleteRule: 'restrict' })
	actor!: User;

	@Enum(() => SupportTicketEventType)
	eventType!: SupportTicketEventType;

	@Property({ nullable: true })
	previousValue?: string;

	@Property()
	newValue!: string;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}