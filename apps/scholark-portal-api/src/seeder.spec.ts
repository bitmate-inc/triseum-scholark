import {
	describe,
	expect,
	it,
} from '@jest/globals';

import {
	triseumCatalogSeedData,
	triseumCatalogUserSeedList,
	triseumSectionSeedData,
	triseumSectionUserSeedList,
} from './seeder/triseum.data';

describe('Triseum seed profiles', () => {
	it('seeds user1 as admin, user2 as a publisher member, and three ARTé games with their versions', () => {
		expect(triseumCatalogUserSeedList.map(({ email }) => email)).toEqual([
			'user1@scholark.com',
			'user2@scholark.com',
		]);
		expect(triseumCatalogSeedData.gameSeedList.map(({ slug }) => slug)).toEqual([
			'arte-mecenas',
			'arte-lumiere',
			'arte-hemut',
		]);
		expect(triseumCatalogSeedData.publisherMemberSeedList).toEqual([
			{ email: 'user1@scholark.com', publisherSlug: 'triseum' },
			{ email: 'user2@scholark.com', publisherSlug: 'triseum' },
		]);
		expect(triseumCatalogSeedData.gameVersionSeedList).toHaveLength(6);
		expect(triseumCatalogSeedData.publicListingSeedList).toHaveLength(0);
		expect(triseumCatalogSeedData.userGameLicenseSeedList).toHaveLength(0);
	});

	it('seeds one section, assigned game, and user1 acquisition with admin and teacher accounts', () => {
		expect(triseumSectionUserSeedList.map(({ email }) => email)).toEqual([
			'user1@scholark.com',
			'user2@scholark.com',
		]);
		expect(triseumSectionSeedData.institutionSeedList).toHaveLength(1);
		expect(triseumSectionSeedData.courseSeedList).toHaveLength(1);
		expect(triseumSectionSeedData.sectionSeedList).toHaveLength(1);
		expect(triseumSectionSeedData.sectionGameListingSeedList).toHaveLength(1);
		expect(triseumSectionSeedData.userGameLicenseSeedList).toHaveLength(3);
		expect(triseumSectionSeedData.userGameLicenseSeedList.every((seed) =>
			seed.email === 'user1@scholark.com'
			&& seed.sectionGameListingSeedId === triseumSectionSeedData.sectionGameListingSeedList[0].id,
		)).toBe(true);
		expect(triseumSectionSeedData.userGameLicenseSeedList.map(({ acquisitionMechanism }) => acquisitionMechanism))
			.toEqual(['user_paid', 'user_paid', 'user_paid']);
		expect(triseumSectionSeedData.userGameLicenseSeedList.map(({ acquiredAt }) => acquiredAt?.toISOString()))
			.toEqual([
				'2026-10-22T00:00:00.000Z',
				'2026-11-02T00:00:00.000Z',
				'2026-11-13T00:00:00.000Z',
			]);
		expect(triseumSectionSeedData.publisherMemberSeedList).toEqual([
			{ email: 'user1@scholark.com', publisherSlug: 'triseum' },
			{ email: 'user2@scholark.com', publisherSlug: 'triseum' },
		]);
		expect(triseumSectionSeedData.gameProgressSnapshotSeedList).toMatchObject([
			{
				gameLicenseSeedId: '00000000-0000-4000-8000-000000000905',
				schemaVersion: 2,
				content: {
					sectionList: expect.arrayContaining([
						expect.objectContaining({ sectionIndex: '0', completed: true, metrics: { powerScore: 2_400, turns: 21 } }),
					]),
					summary: { completionPercent: 25 },
				},
			},
		]);
		expect(triseumSectionSeedData.sectionGameGradingRuleSeedList).toMatchObject([
			{
				sectionGameListingSeedId: triseumSectionSeedData.sectionGameListingSeedList[0].id,
				config: {
					method: 'completion_threshold',
					completionThresholdPercent: 100,
					progressSchemaVersion: 2,
					scoreMaximum: 100,
					sectionIndexList: ['0', '1', '2', '3'],
				},
			},
		]);
	});
});