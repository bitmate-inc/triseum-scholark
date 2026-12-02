import { validate } from 'class-validator';

import { CreateAdminSectionRequestDto, UpdateAdminSectionRequestDto } from './admin.section.mutation.dto';

const courseId = '00000000-0000-4000-8000-000000000001';

async function hasCourseError(dto: CreateAdminSectionRequestDto | UpdateAdminSectionRequestDto): Promise<boolean> {
	return (await validate(dto)).some(({ property }) => property === 'courseIdList');
}

describe('section course validation', () => {
	it('requires a course when creating a section', async () => {
		const dto = new CreateAdminSectionRequestDto();
		expect(await hasCourseError(dto)).toBe(true);
		dto.courseIdList = [];
		expect(await hasCourseError(dto)).toBe(true);
		dto.courseIdList = [courseId];
		expect(await hasCourseError(dto)).toBe(false);
	});

	it('allows an unrelated update and rejects clearing the course list', async () => {
		const dto = new UpdateAdminSectionRequestDto();
		expect(await hasCourseError(dto)).toBe(false);
		expect(await hasCourseError(Object.assign(dto, { courseIdList: null }))).toBe(true);
		dto.courseIdList = [];
		expect(await hasCourseError(dto)).toBe(true);
		dto.courseIdList = [courseId];
		expect(await hasCourseError(dto)).toBe(false);
	});
});
