import { EntityManager } from '@mikro-orm/postgresql';

import { GameLicense } from '../../game/model/game.license.entity';
import { GameProgressSnapshot } from '../../game/model/game.progress.snapshot.entity';
import { GameGradeResult } from '../model/game.grade.result.entity';
import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameGradingRule } from '../model/section.game.grading.rule.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getGameProgressSnapshotHash } from '../service/game.progress.snapshot.hash';
import { GetInstructorSectionQuery } from './get.instructor.portal.query';

describe('GetInstructorSectionQuery', () => {
	const find = jest.fn();
	const findOne = jest.fn();
	const entityManager = { find, findOne } as unknown as EntityManager;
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
		const gradingRuleList = [{ sectionGameListing: { id: 'listing-1' }, revision: 1 }];
		const progressContent = { summary: { completionPercent: 85 } };
		const progressSnapshotList = [{
			content: progressContent,
			gameLicense: { id: 'license-1' },
			schemaVersion: 1,
		}];
		const gradeResultList = [
			{ gameLicense: { id: 'license-1' }, gradingRule: gradingRuleList[0], sourceProgressHash: 'stale-hash' },
			{
				gameLicense: { id: 'license-1' },
				gradingRule: gradingRuleList[0],
				sourceProgressHash: getGameProgressSnapshotHash(1, progressContent),
			},
		];
		findOne
			.mockResolvedValueOnce(instructorUser)
			.mockResolvedValueOnce(section);
		find
			.mockResolvedValueOnce(listingList)
			.mockResolvedValueOnce(licenseList)
			.mockResolvedValueOnce(gradingRuleList)
			.mockResolvedValueOnce(progressSnapshotList)
			.mockResolvedValueOnce(gradeResultList);

		const result = await query.execute('user-1', 'section-1');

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
			{ section: 'section-1' },
			expect.objectContaining({ populate: ['gameVersion.game.publisher'] }),
		);
		expect(find).toHaveBeenNthCalledWith(
			2,
			GameLicense,
			{ sectionGameListing: { id: { $in: ['listing-1'] } } },
			expect.objectContaining({ populate: ['user', 'sectionGameListing'] }),
		);
		expect(find).toHaveBeenNthCalledWith(
			3,
			SectionGameGradingRule,
			{ sectionGameListing: { id: { $in: ['listing-1'] } } },
			expect.objectContaining({ orderBy: { revision: 'DESC' } }),
		);
		expect(find).toHaveBeenNthCalledWith(
			4,
			GameProgressSnapshot,
			{ gameLicense: { $in: licenseList } },
		);
		expect(find).toHaveBeenNthCalledWith(
			5,
			GameGradeResult,
			expect.objectContaining({ gameLicense: { $in: licenseList } }),
			expect.objectContaining({ populate: ['gradingRule'] }),
		);
		expect(result).toEqual({
			section,
			sectionGameListingList: listingList,
			gameLicenseList: licenseList,
			progressSnapshotList,
			gradingRuleList,
			gradeResultList: [gradeResultList[1]],
		});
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