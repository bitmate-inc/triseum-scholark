import { Module } from '@nestjs/common';

import { CalculateGameLicenseGradeCommand } from '../education/command/calculate.game.license.grade.command';
import { CreateSectionGameGradingRuleCommand } from '../education/command/create.section.game.grading.rule.command';
import { FreezeDueSectionGradesCommand } from '../education/command/freeze.due.section.grades.command';
import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';

const providers = [
	CalculateGameLicenseGradeCommand,
	CreateSectionGameGradingRuleCommand,
	FreezeDueSectionGradesCommand,
];

@Module({
	imports: [EducationModule, GameModule],
	providers,
	exports: providers,
})
export class GradingModule {}
