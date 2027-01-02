import type { InstructorSectionListItemResponseDto } from "../../../api/client/api/generated-api";

export function sectionTitle(section: InstructorSectionListItemResponseDto) {
	const course = section.courseList.length === 1 ? section.courseList[0]?.name : undefined;
	return course && !section.name.toLowerCase().includes(course.toLowerCase())
		? `${course} · ${section.name}`
		: section.name;
}
