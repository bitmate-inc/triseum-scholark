import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property
} from '@mikro-orm/decorators/legacy';

import { Game } from './game.entity';
import { GameVersion } from './game.version.entity';

export const gameResourceTypes = ['document', 'video', 'link'] as const;
export const gameResourceAudiences = ['public', 'license_holder', 'instructor'] as const;

@Entity({ tableName: 'game_resource' })
export class GameResource {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => Game, { deleteRule: 'cascade' })
	game!: Game;

	@ManyToOne(() => GameVersion, { nullable: true, deleteRule: 'cascade' })
	gameVersion?: GameVersion | null;

	@Property()
	title!: string;

	@Property({ type: 'text', nullable: true })
	description?: string | null;

	@Property()
	group!: string;

	@Property({ type: 'string' })
	type!: typeof gameResourceTypes[number];

	@Property({ type: 'string' })
	audience!: typeof gameResourceAudiences[number];

	@Property({ type: 'text' })
	url!: string;

	@Property({ type: 'integer' })
	sortOrder!: number;

	@Property({ type: 'datetime', nullable: true })
	publishedAt?: Date | null;

}
