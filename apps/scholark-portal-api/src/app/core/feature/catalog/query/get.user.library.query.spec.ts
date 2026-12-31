import { GameAcquisition } from '../../acquisition/model/game.acquisition.entity';
import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../../grading/model/game.grade.result.entity';
import { SectionGameGradingRule } from '../../grading/model/section.game.grading.rule.entity';
import { GetUserLibraryQuery } from './get.user.library.query';

describe(GetUserLibraryQuery.name, () => {
	it('loads only the requested page while keeping institution choices independent of the filter', async () => {
		const entityManager = {
			findAndCount: jest.fn().mockResolvedValue([[], 25]),
			execute: jest.fn().mockResolvedValue([{ id: 'other', name: 'Other', slug: 'other', latest: new Date() }]),
		};
		const query = new GetUserLibraryQuery(entityManager as never);

		await expect(query.getList('student', true, true, { limit: 10, offset: 30 }, 'selected')).resolves.toEqual({
			itemList: [], totalItemCount: 25, recentInstitutionId: 'other',
			institutionList: [{ id: 'other', name: 'Other', slug: 'other' }],
		});
		expect(entityManager.findAndCount).toHaveBeenCalledWith(
			GameLicense, { user: 'student', sectionGameListing: { section: { institution: 'selected' } } },
			expect.objectContaining({ limit: 10, offset: 30, orderBy: [expect.any(Object), { endAt: 'desc', createdAt: 'desc', id: 'asc' }] }),
		);
		expect(entityManager.execute).toHaveBeenCalledWith(expect.any(String), ['student']);
	});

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

	it('restricts a detailed lookup to a section license owned by the requesting student', async () => {
		const em = { find: jest.fn().mockResolvedValue([]) };
		await expect(new GetUserLibraryQuery(em as never).execute('student', true, 'other-license')).resolves.toEqual([]);
		expect(em.find).toHaveBeenCalledWith(
			GameLicense, { user: 'student', id: 'other-license', sectionGameListing: { $ne: null } }, expect.anything(),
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

		expect(result).toEqual([{ license, acquisition, progressSnapshot, referenceDate: expect.any(Date) }]);
		expect(entityManager.find).toHaveBeenCalledWith(GameProgressSnapshot, {
			gameLicense: { $in: [license] },
		}, { exclude: ['cutoffSnapshot'] });
	});

	it('calculates a live grade before the cutoff', async () => {
		const sectionGameListing = {
			id: 'listing', endAt: new Date('2100-01-01'), gameVersion: {
				progressStructure: { schemaVersion: 1, sectionList: [] },
			}
		};
		const license = { id: 'license', sectionGameListing, gameVersion: sectionGameListing.gameVersion };
		const snapshot = { gameLicense: license, schemaVersion: 1, content: { summary: { completionPercent: 100 } } };
		const rule = {
			sectionGameListing, config: {
				method: 'completion_threshold', progressSchemaVersion: 1, sectionIndexList: [], scoreMaximum: 10,
				completionThresholdPercent: 80,
			}
		};
		const find = jest.fn(async (entity: unknown) => {
			if (entity === GameLicense) return [license];
			if (entity === GameProgressSnapshot) return [snapshot];
			if (entity === SectionGameGradingRule) return [rule];
			return [];
		});
		const [result] = await new GetUserLibraryQuery({ find } as never).execute('user');
		expect(result.gradeResult?.id).toBeUndefined();
		expect(result.gradeResult?.content.scoreGiven).toBe(10);
		expect(find.mock.calls.some(([entity]) => entity === GameGradeResult)).toBe(false);
	});
});
