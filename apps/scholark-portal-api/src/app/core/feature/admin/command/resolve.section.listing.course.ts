import { BadRequestException } from '@nestjs/common';

import type { Course } from '../../education/model/course.entity';
import type { Section } from '../../education/model/section.entity';

export function resolveSectionListingCourse(section: Section, courseId?: string): Course {
	const courseList = section.courseList.getItems();
	if (courseList.length === 0) {
		throw new BadRequestException('Link a course to the section before creating a game listing.');
	}
	if (courseId) {
		const course = courseList.find(({ id }) => id === courseId);
		if (!course) {
			throw new BadRequestException('The selected course must be linked to this section.');
		}
		return course;
	}
	if (courseList.length > 1) {
		throw new BadRequestException('Choose a course for this cross-listed section game.');
	}
	return courseList[0];
}
