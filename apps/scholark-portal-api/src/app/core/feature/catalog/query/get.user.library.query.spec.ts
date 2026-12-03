import { GameGradeResult } from '../../education/model/game.grade.result.entity';
import { SectionGameGradingRule } from '../../education/model/section.game.grading.rule.entity';
import { getGameProgressSnapshotHash } from '../../education/service/game.progress.snapshot.hash';
import { GameAcquisition } from '../../game/model/game.acquisition.entity';
import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GetUserLibraryQuery } from './get.user.library.query';

describe(GetUserLibraryQuery.name, () => {
	it('filters to section licenses in the portal scope before loading related data', async () => {
		const entityManager = { find: jest.fn().mockResolvedValue([]) };
		const query = new GetUserLibraryQuery(entityManager as never);

		await expect(query.execute('user-1', true)).resolves.toEqual([]);
		expect(entityManager.find).toHaveBeenCalledTimes(1);
		expect(entityManager.find).toHaveBeenCalledWith(
			GameLicense,
			{ user: 'user-1', sectionGameListing: { $ne: null } },
			expect.any(Object),
		);
	});

	it('returns progress snapshots matched to each license in one bulk query', async () => {
		const license = {
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			endAt: new Date('2027-01-01T00:00:00.000Z'),
			id: 'license-1',
			isActive: () => true,
			startAt: new Date('2026-01-01T00:00:00.000Z'),
		} as unknown as GameLicense;
		const acquisition = { id: 'acquisition-1', license } as GameAcquisition;
		const progressSnapshot = {
			content: { summary: { completionPercent: 54 } },
			gameLicense: license,
			schemaVersion: 1,
		} as GameProgressSnapshot;
		const entityManager = {
			find: jest.fn(async (entity: unknown) => {
				if (entity === GameLicense) return [license];
				if (entity === GameAcquisition) return [acquisition];
				if (entity === GameProgressSnapshot) return [progressSnapshot];
				return [];
			}),
		};
		const query = new GetUserLibraryQuery(entityManager as never);

		const result = await query.execute('user-1');

		expect(result).toEqual([{ license, acquisition, progressSnapshot }]);
		expect(entityManager.find).toHaveBeenCalledWith(GameProgressSnapshot, {
			gameLicense: { $in: [license] },
		});
	});

	it('returns only the latest-rule grade result for the current snapshot', async () => {
		const sectionGameListing = { id: 'listing-1' };
		const license = {
			sectionGameListing,
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			endAt: new Date('2027-01-01T00:00:00.000Z'),
			id: 'license-1',
			isActive: () => true,
			startAt: new Date('2026-01-01T00:00:00.000Z'),
		} as unknown as GameLicense;
		const progressSnapshot = {
			content: { summary: { completionPercent: 54 } },
			gameLicense: license,
			schemaVersion: 1,
		} as GameProgressSnapshot;
		const latestGradingRule = { sectionGameListing, id: 'rule-2', revision: 2 } as SectionGameGradingRule;
		const olderGradingRule = { sectionGameListing, id: 'rule-1', revision: 1 } as SectionGameGradingRule;
		const currentGradeResult = {
			content: { scoreGiven: 80, scoreMaximum: 100 },
			createdAt: new Date('2026-02-02T00:00:00.000Z'),
			gameLicense: license,
			gradingRule: latestGradingRule,
			sourceProgressHash: getGameProgressSnapshotHash(progressSnapshot.schemaVersion, progressSnapshot.content),
		} as GameGradeResult;
		const gradeQuery = {
			select: jest.fn().mockReturnThis(),
			distinctOn: jest.fn().mockReturnThis(),
			where: jest.fn().mockReturnThis(),
			andWhere: jest.fn().mockReturnThis(),
			orderBy: jest.fn().mockReturnThis(),
			getResultList: jest.fn().mockResolvedValue([currentGradeResult]),
		};
		const entityManager = {
			createQueryBuilder: jest.fn().mockReturnValue(gradeQuery),
			populate: jest.fn(),
			find: jest.fn(async (entity: unknown) => {
				if (entity === GameLicense) return [license];
				if (entity === GameProgressSnapshot) return [progressSnapshot];
				if (entity === SectionGameGradingRule) return [latestGradingRule, olderGradingRule];
				return [];
			}),
		};
		const query = new GetUserLibraryQuery(entityManager as never);

		const result = await query.execute('user-1');

		expect(result[0].gradeResult).toBe(currentGradeResult);
		expect(entityManager.createQueryBuilder).toHaveBeenCalledWith(GameGradeResult, 'grade');
		expect(gradeQuery.where).toHaveBeenCalledWith({
			gameLicense: { $in: [license] },
			gradingRule: { $in: [latestGradingRule] },
		});
		expect(gradeQuery.andWhere).toHaveBeenCalledWith({
			$or: expect.arrayContaining([{
				gameLicense: license.id,
				sourceProgressHash: currentGradeResult.sourceProgressHash,
			}]),
		});
	});
});
