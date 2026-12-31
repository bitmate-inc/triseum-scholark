import {
	Injectable,
	Logger,
	type OnApplicationBootstrap,
	type OnModuleDestroy
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import type { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { GameLicenseRepository } from '../../game/repository/game.license.repository';
import { GameProgressSnapshotRepository } from '../../gameplay/repository/game.progress.snapshot.repository';
import { SectionGameGradingRuleRepository } from '../repository/section.game.grading.rule.repository';
import { CalculateGameLicenseGradeCommand } from './calculate.game.license.grade.command';

@Injectable()
export class FreezeDueSectionGradesCommand implements OnApplicationBootstrap, OnModuleDestroy {

	private readonly logger = new Logger(FreezeDueSectionGradesCommand.name);
	private timer?: ReturnType<typeof setTimeout>;
	private running?: Promise<void>;
	private stopped = false;

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly ruleRepository: SectionGameGradingRuleRepository,
		private readonly licenseRepository: GameLicenseRepository,
		private readonly progressRepository: GameProgressSnapshotRepository,
		private readonly calculator: CalculateGameLicenseGradeCommand,
	) {}

	onApplicationBootstrap(): void {
		this.schedule(0);
	}

	async onModuleDestroy(): Promise<void> {
		this.stopped = true;
		clearTimeout(this.timer);
		await this.running;
	}

	private schedule(delay: number): void {
		if (this.stopped) {
			return;
		}
		this.timer = setTimeout(() => {
			this.running = this.execute()
				.then((more) => this.schedule(more ? 0 : 5_000))
				.catch((error: unknown) => {
					this.logger.error('Unable to finalize section grades', error);
					this.schedule(5_000);
				});
		}, delay);
		this.timer.unref();
	}

	async execute(now = new Date()): Promise<boolean> {
		let claimed: SectionGameListing | undefined;
		try {
			return await this.unitOfWork.transactional(async () => {
				const listing = await this.listingRepository.findDueForGradeFreeze(now);
				if (!listing) return false;
				claimed = { ...listing } as SectionGameListing;
				const rule = await this.ruleRepository.findForListing(listing.id!);
				const licenseList = rule
					? await this.licenseRepository.findForGradingBatch(listing.id!, listing.gradeFreezeCursor)
					: [];
				if (!rule || licenseList.length === 0) {
					listing.gradesFrozenAt = now;
				} else {
					const snapshotList = await this.progressRepository.findForGrading(licenseList);
					await this.calculator.freezeBatch(licenseList, snapshotList, rule, listing.endAt);
					listing.gradeFreezeCursor = licenseList.at(-1)!.id;
				}
				listing.gradeFreezeFailureCount = 0;
				listing.gradeFreezeRetryAt = undefined;
				await this.listingRepository.save(listing);
				return true;
			});
		} catch (error) {
			if (!claimed) throw error;
			this.logger.error(`Grade freeze failed for listing ${claimed.id} at cursor ${claimed.gradeFreezeCursor ?? 'start'}`, error);
			const failedListing = claimed;
			await this.unitOfWork.transactional(() => this.listingRepository.deferGradeFreeze(failedListing, now));
			return true;
		}
	}

}
