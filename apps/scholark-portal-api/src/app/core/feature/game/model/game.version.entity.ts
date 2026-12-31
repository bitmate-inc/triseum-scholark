import type { Opt } from '@mikro-orm/core';
import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique,
} from '@mikro-orm/decorators/legacy';

import { EulaRevision } from './eula.revision.entity';
import { Game } from './game.entity';
import type { GameProgressStructure } from './game.progress.structure';

export function isGameVersionSupported(
	version: { supportedUntil?: string | null },
	referenceDate = new Date(),
): boolean {
	return !version.supportedUntil || version.supportedUntil >= referenceDate.toISOString().slice(0, 10);
}

export function wasGameVersionPublished(version: GameVersion, at: Date): boolean {
	const settings = version.runtimeHistory?.find(({ effectiveUntil }) => effectiveUntil && Date.parse(effectiveUntil) > at.getTime());
	return settings ? Boolean(settings.runUrl && settings.publishedAt && Date.parse(settings.publishedAt) <= at.getTime()) : version.isPublished(at);
}

@Entity({ tableName: 'game_version' })
@Unique({ properties: ['game', 'publisherVersion'] })
export class GameVersion {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@Property({ type: 'integer', default: 0 })
	editRevision: number & Opt = 0;

	@Property({ type: 'json', nullable: true, hidden: true, lazy: true })
	runtimeHistory?: { revision: number; runUrl?: string | null; publisherVersion?: string; publishedAt?: string; effectiveUntil?: string; progressStructure?: GameProgressStructure }[];

	@ManyToOne(() => Game, { deleteRule: 'cascade' })
	game!: Game;

	@Property({ nullable: true, type: 'text' })
	description?: string;

	@Property()
	publisherVersion!: string;

	@Property({ nullable: true, type: 'date' })
	supportedUntil?: string | null;

	@Property({ type: 'string', nullable: true })
	runUrl?: string | null;

	@ManyToOne(() => EulaRevision, { nullable: true, deleteRule: 'restrict' })
	eulaRevision?: EulaRevision | null;

	@Property({ nullable: true, type: 'json' })
	progressStructure?: GameProgressStructure;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

	@Property({ nullable: true })
	publishedAt?: Date;

	isPublished(referenceDate: Date = new Date()): boolean {
		return Boolean(this.runUrl) && this.publishedAt != null && this.publishedAt <= referenceDate;
	}

}
