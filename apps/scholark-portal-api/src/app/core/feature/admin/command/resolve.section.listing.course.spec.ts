import { BadRequestException } from '@nestjs/common';

import type { Course } from '../../education/model/course.entity';
import type { Section } from '../../education/model/section.entity';
import { resolveSectionListingCourse } from './resolve.section.listing.course';

const standard = { id: 'standard', courseType: 'standard' } as Course;
const gameBased = { id: 'game-based', courseType: 'game-based' } as Course;

function sectionWith(...courseList: Course[]): Section {
	return { courseList: { getItems: () => courseList } } as unknown as Section;
}

describe(resolveSectionListingCourse.name, () => {
	it('inherits from the only linked course', () => {
		expect(resolveSectionListingCourse(sectionWith(gameBased))?.courseType).toBe('game-based');
	});

	it('resolves the selected course on cross-listed sections', () => {
		expect(resolveSectionListingCourse(sectionWith(standard, gameBased), gameBased.id)).toBe(gameBased);
		expect(() => resolveSectionListingCourse(sectionWith(standard, gameBased))).toThrow(BadRequestException);
	});

	it('rejects a course from another section and rejects unlinked sections', () => {
		expect(() => resolveSectionListingCourse(sectionWith(standard), gameBased.id)).toThrow(BadRequestException);
		expect(() => resolveSectionListingCourse(sectionWith())).toThrow(BadRequestException);
	});
});
