import { EntityManager } from '@mikro-orm/postgresql';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../gameplay/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../../grading/model/game.grade.result.entity';
import { SectionGameGradingRule } from '../../grading/model/section.game.grading.rule.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { GetInstructorSectionQuery } from './get.instructor.portal.query';

describe('GetInstructorSectionQuery', () => {
	const find = jest.fn();
	const findOne = jest.fn();
	const execute = jest.fn();
	const entityManager = { execute, find, findOne } as unknown as EntityManager;
	const query = new GetInstructorSectionQuery(entityManager);

	beforeEach(() => {
		find.mockReset();
		findOne.mockReset();
	});

	it('restricts sections to assigned instructors and rosters to section listings', async () => {
		const instructorUser = { instructor: { id: 'instructor-1' } };
		const section = { id: 'section-1' };
		const listingList = [{ id: 'listing-1' }];
		const licenseList = [{ id: 'license-1' }];
		const gradingRuleList = [{ sectionGameListing: { id: 'listing-1' } }];
		const progressContent = { summary: { completionPercent: 85 } };
		const progressSnapshotList = [{
			content: progressContent,
			gameLicense: { id: 'license-1' },
			schemaVersion: 1,
		}];
		findOne
			.mockResolvedValueOnce(instructorUser)
			.mockResolvedValueOnce(section);
		find
			.mockResolvedValueOnce(listingList)
			.mockResolvedValueOnce(licenseList)
			.mockResolvedValueOnce(gradingRuleList)
			.mockResolvedValueOnce(progressSnapshotList);

		execute.mockResolvedValueOnce([{ id: 'license-1', listing_id: 'listing-1', total: 1 }]);
		const result = await query.execute('user-1', 'section-1', { listingId: 'listing-1', studentId: 'student-1' });

		expect(findOne).toHaveBeenNthCalledWith(
			1,
			InstructorUser,
			{ user: 'user-1' },
			{ populate: ['instructor'] },
		);
		expect(findOne).toHaveBeenNthCalledWith(
			2,
			Section,
			{ id: 'section-1', instructorList: 'instructor-1' },
			{ populate: ['institution', 'courseList'] },
		);
		expect(find).toHaveBeenNthCalledWith(
			1,
			SectionGameListing,
			{ section: 'section-1', id: 'listing-1' },
			expect.objectContaining({ populate: ['gameVersion.game.publisher', 'customization'] }),
		);
		expect(find).toHaveBeenNthCalledWith(
			2,
			GameLicense,
			{ id: { $in: ['license-1'] } },
			expect.objectContaining({ populate: ['user', 'sectionGameListing', 'gameVersion'] }),
		);
		expect(find).toHaveBeenNthCalledWith(
			3,
			SectionGameGradingRule,
			{ sectionGameListing: { id: { $in: ['listing-1'] } } },
		);
		expect(find).toHaveBeenNthCalledWith(
			4,
			GameProgressSnapshot,
			{ gameLicense: { $in: licenseList } },
			{ exclude: ['cutoffSnapshot'] },
		);
		expect(result).toEqual({
			referenceDate: expect.any(Date),
			section,
			sectionGameListingList: listingList,
			rosterCountByListingId: new Map([['listing-1', 1]]),
			includeProgressDetails: true,
			gameLicenseList: licenseList,
			progressSnapshotList,
			gradingRuleList,
			gradeResultList: [],
		});
	});

	it.each([false, true])('returns the correct detail grade when the listing has expired: %s', async (expired) => {
		const progressStructure = { schemaVersion: 1, sectionList: [] };
		const listing = { id: 'listing-1', gradesFrozenAt: expired ? new Date() : undefined, endAt: new Date(Date.now() + (expired ? -60_000 : 60_000)) };
		const license = { id: 'license-1', sectionGameListing: listing, gameVersion: { progressStructure } };
		const snapshot = { gameLicense: license, schemaVersion: 1, content: { summary: { completionPercent: 85 } } };
		const rule = {
			revision: 1,
			sectionGameListing: listing,
			config: {
				method: 'completion_threshold', progressSchemaVersion: 1, sectionIndexList: [], scoreMaximum: 10, completionThresholdPercent: 80,
			},
		};
		const frozen = { ruleRevision: 1, gameLicense: license, gradingRule: rule, content: { scoreGiven: 0 } };

		findOne.mockResolvedValueOnce({ instructor: { id: 'instructor-1' } }).mockResolvedValueOnce({ id: 'section-1' });
		find.mockResolvedValueOnce([listing]).mockResolvedValueOnce([license]).mockResolvedValueOnce([rule]).mockResolvedValueOnce([snapshot]);
		execute.mockResolvedValueOnce([{ id: license.id, listing_id: listing.id, total: 1 }]);
		if (expired) {
			find.mockResolvedValueOnce([frozen]);
		}

		const result = await query.execute('user-1', 'section-1', { listingId: listing.id, studentId: 'student-1' });

		if (expired) {
			expect(result?.gradeResultList).toEqual([frozen]);
			expect(find).toHaveBeenLastCalledWith(GameGradeResult, expect.objectContaining({ frozen: true }), expect.anything());
		} else {
			expect(result?.gradeResultList).toEqual([expect.objectContaining({
				gameLicense: license,
				gradingRule: rule,
				content: expect.objectContaining({ scoreGiven: 10, scoreMaximum: 10 }),
			})]);
			expect(find).toHaveBeenCalledTimes(4);
		}
	});

	it('does not query student licenses when the section has no game listings', async () => {
		findOne
			.mockResolvedValueOnce({ instructor: { id: 'instructor-1' } })
			.mockResolvedValueOnce({ id: 'section-1' });
		find.mockResolvedValueOnce([]);

		const result = await query.execute('user-1', 'section-1');

		expect(find).toHaveBeenCalledTimes(1);
		expect(result?.gameLicenseList).toEqual([]);
		expect(result?.progressSnapshotList).toEqual([]);
		expect(result?.gradingRuleList).toEqual([]);
		expect(result?.gradeResultList).toEqual([]);
	});

	it('returns no section data when the instructor is not assigned', async () => {
		findOne
			.mockResolvedValueOnce({ instructor: { id: 'instructor-1' } })
			.mockResolvedValueOnce(null);

		const result = await query.execute('user-1', 'other-section');

		expect(result).toBeUndefined();
		expect(find).not.toHaveBeenCalled();
	});
});