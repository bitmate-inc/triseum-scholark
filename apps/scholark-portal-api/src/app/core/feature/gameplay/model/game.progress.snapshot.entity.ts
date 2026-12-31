import type { Opt } from '@mikro-orm/core';
import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique,
} from '@mikro-orm/decorators/legacy';

import { GameLicense } from '../../game/model/game.license.entity';

export type GameProgressMetricMap = Record<string, number | null>;

export type GameProgressSummary = {
	playTimeSeconds?: number | null;
	sessionCount?: number | null;
	completionPercent?: number | null;
	completed?: boolean | null;
	metrics?: GameProgressMetricMap | null;
};

export type GameProgressSection = {
	sectionIndex: string;
	metrics?: GameProgressMetricMap | null;
	completionPercent?: number | null;
	completed?: boolean | null;
};

export type GameProgressSnapshotContent = {
	summary?: GameProgressSummary | null;
	sectionList?: GameProgressSection[];
};

@Entity({ tableName: 'game_progress_snapshot' })
@Unique({ properties: ['gameLicense'] })
export class GameProgressSnapshot {

	// Populated only by summary projections.
	progressState?: 'complete' | 'incomplete' | 'unknown' | 'incompatible';
	displayCompletion?: number;

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => GameLicense, { deleteRule: 'restrict' })
	gameLicense!: GameLicense;

	@Property()
	schemaVersion!: number;

	@Property({ type: 'json' })
	content!: GameProgressSnapshotContent;

	@Property({ type: 'json', nullable: true, hidden: true, lazy: true })
	schemaHistory?: Record<string, { content: GameProgressSnapshotContent; updatedAt: string; revisionId?: string; revisionNumber?: number }>;

	@Property({ type: 'uuid', nullable: true })
	revisionId?: string;

	@Property({ type: 'integer', default: 0 })
	revisionNumber: number & Opt = 0;

	@Property({ type: 'boolean', default: false })
	powerScoreIndexed?: boolean;

	@Property({ type: 'json', nullable: true })
	cutoffSnapshot?: {
		content: GameProgressSnapshotContent;
		schemaVersion: number;
		updatedAt: string;
		revisionId: string;
		revisionNumber: number;
	};

	@Property({ onCreate: () => new Date(), onUpdate: () => new Date() })
	updatedAt?: Date;

}