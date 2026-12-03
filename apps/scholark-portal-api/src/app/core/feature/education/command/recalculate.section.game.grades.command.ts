import { Injectable } from '@nestjs/common';

import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { GameProgressSnapshotRepository } from '../../game/repository/game.progress.snapshot.repository';
import type { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { CalculateGameLicenseGradeCommand } from './calculate.game.license.grade.command';

@Injectable()
export class RecalculateSectionGameGradesCommand {

	constructor(
		private readonly licenseRepository: GameLicenseRepository,
		private readonly progressRepository: GameProgressSnapshotRepository,
		private readonly calculateGameLicenseGradeCommand: CalculateGameLicenseGradeCommand,
	) {}

	async execute(gradingRule: SectionGameGradingRule, cutoff: Date): Promise<void> {
		let afterId: string | undefined;
		while (true) {
			const licenseList = await this.licenseRepository.findForGradingBatch(gradingRule.sectionGameListing.id!, afterId);
			if (licenseList.length === 0) {
				return;
			}
			const snapshotList = await this.progressRepository.findBy({
				gameLicense: { $in: licenseList.map(({ id }) => id!) },
				updatedAt: { $lte: cutoff },
			});
			await this.calculateGameLicenseGradeCommand.gradeBatch(licenseList, snapshotList, gradingRule, cutoff);
			afterId = licenseList.at(-1)!.id;
		}
	}

}