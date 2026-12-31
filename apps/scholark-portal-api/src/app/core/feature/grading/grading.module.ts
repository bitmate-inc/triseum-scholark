import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { GameplayModule } from '../gameplay/gameplay.module';
import { CalculateGameLicenseGradeCommand } from './command/calculate.game.license.grade.command';
import { CreateSectionGameGradingRuleCommand } from './command/create.section.game.grading.rule.command';
import { FreezeDueSectionGradesCommand } from './command/freeze.due.section.grades.command';
import { GameGradeResult } from './model/game.grade.result.entity';
import { SectionGameGradingRule } from './model/section.game.grading.rule.entity';
import { GameGradeResultRepository } from './repository/game.grade.result.repository';
import { SectionGameGradingRuleRepository } from './repository/section.game.grading.rule.repository';

const providers = [
	SectionGameGradingRuleRepository,
	GameGradeResultRepository,

	CalculateGameLicenseGradeCommand,
	CreateSectionGameGradingRuleCommand,
	FreezeDueSectionGradesCommand,
];

@Module({
	imports: [MikroOrmModule.forFeature([SectionGameGradingRule, GameGradeResult]), GameplayModule, EducationModule, GameModule],
	providers,
	exports: providers,
})
export class GradingModule {}
