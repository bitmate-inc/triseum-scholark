import {
	describe,
	expect,
	it,
} from '@jest/globals';

import { SectionGameListing } from '../../core/feature/education/model/section.game.listing.entity';
import type { GetInstructorSectionResult } from '../../core/feature/education/query/get.instructor.portal.query';
import { GameLicense } from '../../core/feature/game/model/game.license.entity';
import { GameProgressSnapshot } from '../../core/feature/game/model/game.progress.snapshot.entity';
import { InstructorSectionResponseDto } from './instructor.dto';

function createLicense(
	id: string,
	startAt: Date,
	endAt: Date,
	createdAt: Date,
): GameLicense {
	const license = new GameLicense();
	Object.assign(license, {
		sectionGameListing: { id: 'listing-1' },
		createdAt,
		endAt,
		id,
		startAt,
		user: { email: 'user1@scholark.com', firstName: 'Test', id: 'user-1', lastName: 'User' },
	});

	return license;
}

describe('InstructorSectionResponseDto', () => {
	it('uses the active license progress instead of a newer-created expired license', () => {
		const referenceDate = new Date();
		const dayMilliseconds = 24 * 60 * 60 * 1000;
		const expiredLicense = createLicense(
			'license-expired',
			new Date(referenceDate.getTime() - 2 * dayMilliseconds),
			new Date(referenceDate.getTime() - 1),
			referenceDate,
		);
		const activeLicense = createLicense(
			'license-active',
			new Date(referenceDate.getTime() - dayMilliseconds),
			new Date(referenceDate.getTime() + dayMilliseconds),
			new Date(referenceDate.getTime() - 3 * dayMilliseconds),
		);
		const progressSnapshot = Object.assign(new GameProgressSnapshot(), {
			content: { summary: { completionPercent: 62 } },
			gameLicense: activeLicense,
			schemaVersion: 1,
			updatedAt: referenceDate,
		});
		const sectionGameListing = {
			endAt: new Date('2026-12-31T23:59:59.999Z'),
			gameVersion: { game: { title: 'ARTé: Mecenas' }, publisherVersion: '2.0', supportedUntil: '2026-11-01' },
			id: 'listing-1',
			isExpired: () => false,
		} as unknown as SectionGameListing;
		const result = {
			section: {
				code: 'ARTE-DEMO-01',
				courseList: { getItems: () => [] },
				id: 'section-1',
				institution: { name: 'Triseum Demo University' },
				language: 'en',
				name: 'ARTé Section Demo',
				slug: 'triseum-demo-section',
			},
			sectionGameListingList: [sectionGameListing],
			gameLicenseList: [expiredLicense, activeLicense],
			progressSnapshotList: [progressSnapshot],
			gradingRuleList: [],
			gradeResultList: [],
		} as unknown as GetInstructorSectionResult;

		const response = InstructorSectionResponseDto.fromQueryResult(result);
		const student = response.sectionGameListingList[0].studentList[0];

		expect(response.sectionGameListingList[0].supportedUntil).toBe('2026-11-01');
		expect(response.sectionGameListingList[0].studentList).toHaveLength(1);
		expect(student.licenseStatus).toBe('active');
		expect(student.progress?.summary?.completionPercent).toBe(62);
	});
});