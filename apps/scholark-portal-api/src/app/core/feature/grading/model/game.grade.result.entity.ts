import type { Opt } from '@mikro-orm/core';
import {
	Entity,
	Index,
	ManyToOne,
	PrimaryKey,
	Property,
	Unique,
} from '@mikro-orm/decorators/legacy';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot, type GameProgressSnapshotContent } from '../../gameplay/model/game.progress.snapshot.entity';
import { SectionGameGradingRule } from './section.game.grading.rule.entity';

export type GameGradeActivityProgress = 'unknown' | 'in_progress' | 'completed';
export type GameGradeProgress = 'not_ready' | 'pending' | 'fully_graded' | 'incompatible';

export type GameGradeSectionResult = {
	sectionIndex: string;
	label: string;
	points: number;
	pointsPossible: number;
	percentage: number;
};

export type GameGradeResultContent = {
	scoreGiven: number | null;
	letterGrade?: string;
	passFail?: 'pass' | 'fail';
	scoreMaximum: number;
	percentage: number | null;
	activityProgress: GameGradeActivityProgress;
	gradingProgress: GameGradeProgress;
	sectionResultList: GameGradeSectionResult[];
};

@Entity({ tableName: 'game_grade_result' })
@Index({ name: 'game_grade_result_effective_grade_idx', properties: ['gameLicense', 'gradingRule', 'sourceProgressUpdatedAt', 'createdAt'] })
@Unique({ properties: ['gameLicense', 'gradingRule'] })
export class GameGradeResult {

	@PrimaryKey({ defaultRaw: 'gen_random_uuid()', type: 'uuid' })
	id?: string;

	@ManyToOne(() => GameLicense, { deleteRule: 'restrict' })
	gameLicense!: GameLicense;

	@ManyToOne(() => SectionGameGradingRule, { deleteRule: 'restrict' })
	gradingRule!: SectionGameGradingRule;

	@Property({ type: 'integer', default: 1 })
	ruleRevision: number & Opt = 1;

	@ManyToOne(() => GameProgressSnapshot, { deleteRule: 'restrict', nullable: true })
	progressSnapshot?: GameProgressSnapshot;

	@Property()
	sourceProgressUpdatedAt!: Date;

	@Property({ type: 'uuid', nullable: true })
	sourceProgressRevisionId?: string;

	@Property({ type: 'integer', default: 0 })
	sourceProgressRevisionNumber: number & Opt = 0;

	@Property({ length: 64 })
	sourceProgressHash!: string;

	@Property({ type: 'json' })
	sourceProgressContent!: GameProgressSnapshotContent;

	@Property({ type: 'json' })
	content!: GameGradeResultContent;

	@Property({ type: 'boolean', default: false })
	frozen?: boolean;

	@Property({ onCreate: () => new Date() })
	createdAt?: Date;

}