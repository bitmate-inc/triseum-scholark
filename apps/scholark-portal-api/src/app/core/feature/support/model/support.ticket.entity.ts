import {
	Entity,
	Enum,
	ManyToOne,
	PrimaryKey,
	Property,
} from '@mikro-orm/decorators/legacy';

import { Course } from '../../education/model/course.entity';
import { Institution } from '../../education/model/institution.entity';
import { GameVersion } from '../../game/model/game.version.entity';
import { User } from '../../user/model/user.entity';

export enum SupportTicketCategory {
	GENERAL = 'general',
	GAME_TECHNICAL_SUPPORT = 'game_technical_support',
	UNLISTED_INSTITUTION = 'unlisted_institution',
	UNLISTED_CLASSROOM = 'unlisted_classroom',
	UNLISTED_GAME = 'unlisted_game',
}

export enum SupportTicketStatus {
	OPEN = 'open',
	IN_PROGRESS = 'in_progress',
	RESOLVED = 'resolved',
}

export enum SupportTicketUrgency {
	NORMAL = 'normal',
	LOW = 'low',
	HIGH = 'high',
}

@Entity({ tableName: 'support_ticket' })
export class SupportTicket {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => User, { deleteRule: 'restrict' })
	requester!: User;

	@Enum(() => SupportTicketCategory)
	category!: SupportTicketCategory;

	@Enum(() => SupportTicketStatus)
	status: SupportTicketStatus = SupportTicketStatus.OPEN;

	@Enum(() => SupportTicketUrgency)
	urgency: SupportTicketUrgency = SupportTicketUrgency.NORMAL;

	@Property()
	subject!: string;

	@ManyToOne(() => Institution, { nullable: true, deleteRule: 'set null' })
	institution?: Institution;

	@Property({ nullable: true })
	institutionNameSnapshot?: string;

	@ManyToOne(() => Course, { nullable: true, deleteRule: 'set null' })
	course?: Course;

	@Property({ nullable: true })
	courseNameSnapshot?: string;

	@ManyToOne(() => GameVersion, { nullable: true, deleteRule: 'set null' })
	gameVersion?: GameVersion;

	@Property({ nullable: true })
	gameTitleSnapshot?: string;

	@Property({ nullable: true })
	gameVersionSnapshot?: string;

	@Property({ nullable: true })
	requestedInstitutionName?: string;

	@Property({ nullable: true })
	requestedCourseName?: string;

	@Property({ nullable: true })
	instructorName?: string;

	@Property({ nullable: true })
	requestedClassroomName?: string;

	@Property({ nullable: true })
	requestedGameTitle?: string;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

	@Property({ onCreate: () => new Date(), onUpdate: () => new Date() })
	updatedAt?: Date;

	@Property({ onCreate: () => new Date() })
	lastActivityAt?: Date;

}