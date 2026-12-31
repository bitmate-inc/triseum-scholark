import type { Opt } from '@mikro-orm/core';
import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique,
} from '@mikro-orm/decorators/legacy';

import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import type { GameProgressStructure } from '../../game/model/game.progress.structure';
import { User } from '../../user/model/user.entity';

export enum SectionGameGradingMethod {
	POINTS = 'points',
	COMPLETION_POINTS = 'completion_points',
	COMPLETION_THRESHOLD = 'completion_threshold',
}

export type SectionGameGradingRuleConfig = {
	schemaVersion: number;
	progressSchemaVersion: number;
	method: SectionGameGradingMethod;
	sectionIndexList: string[];
	scoreMaximum: number;
	completionThresholdPercent?: number;
	levelPoints?: Record<string, number>;
	letterGradeRanges?: GradePointRange<string>[];
	passFailRanges?: GradePointRange<'pass' | 'fail'>[];
};

export type GradePointRange<T> = { minimum: number; maximum: number; value: T };

@Entity({ tableName: 'section_game_grading_rule' })
@Unique({ properties: ['sectionGameListing'] })
export class SectionGameGradingRule {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => SectionGameListing, { deleteRule: 'restrict' })
	sectionGameListing!: SectionGameListing;

	@ManyToOne(() => User, { deleteRule: 'restrict' })
	createdBy!: User;

	@Property({ type: 'integer', default: 1 })
	revision: number & Opt = 1;

	@ManyToOne(() => User, { deleteRule: 'restrict', nullable: true })
	updatedBy?: User;

	@Property({ type: 'datetime', nullable: true })
	updatedAt?: Date;

	@Property({ type: 'json', nullable: true })
	progressStructure?: GameProgressStructure;

	@Property({ type: 'json' })
	config!: SectionGameGradingRuleConfig;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}