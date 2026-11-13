import {
	Entity,
	Enum,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { User } from '../../user/model/user.entity';
import { SupportTicket } from './support.ticket.entity';

export enum SupportMessageVisibility {
	PUBLIC = 'public',
	PRIVATE_NOTE = 'private_note',
}

@Entity({ tableName: 'support_message' })
export class SupportMessage {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => SupportTicket, { deleteRule: 'restrict' })
	ticket!: SupportTicket;

	@ManyToOne(() => User, { deleteRule: 'restrict' })
	author!: User;

	@Enum(() => SupportMessageVisibility)
	visibility!: SupportMessageVisibility;

	@Property({ type: 'text' })
	body!: string;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}