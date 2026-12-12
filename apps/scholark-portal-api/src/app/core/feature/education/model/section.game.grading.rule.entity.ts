import {
	Entity,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique,
} from '@mikro-orm/decorators/legacy';

import { User } from '../../user/model/user.entity';
import { SectionGameListing } from './section.game.listing.entity';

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

	@Property({ type: 'json' })
	config!: SectionGameGradingRuleConfig;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}