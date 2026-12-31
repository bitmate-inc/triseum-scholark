import type { Section } from '../../education/model/section.entity';
import { GetCatalogSectionFinderListQuery } from './get.catalog.section.query';

describe(GetCatalogSectionFinderListQuery.name, () => {
	const section = {
		code: 'ROOM-01',
		description: 'Section description',
		id: 'section-1',
		name: 'Demo section',
		slug: 'demo-section',
		summary: 'Section summary',
	} as Section;
	const queryBuilder = {
		andWhere: jest.fn().mockReturnThis(),
		getResultAndCount: jest.fn().mockResolvedValue([[section], 37]),
		leftJoinAndSelect: jest.fn().mockReturnThis(),
		limit: jest.fn().mockReturnThis(),
		offset: jest.fn().mockReturnThis(),
		orderBy: jest.fn().mockReturnThis(),
		select: jest.fn().mockReturnThis(),
	};
	const createQueryBuilder = jest.fn(() => queryBuilder);
	const execute = jest.fn().mockResolvedValue([{ section_id: section.id, count: 2 }]);
	const query = new GetCatalogSectionFinderListQuery({ createQueryBuilder, getEntityManager: () => ({ execute }) } as never);

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('filters by institution and paginates while returning the total count', async () => {
		const result = await query.execute('  demo  ', 20, 40, 'institution-1');

		expect(createQueryBuilder).toHaveBeenCalledWith('section');
		expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledWith('section.institution', 'institution');
		expect(queryBuilder.andWhere).toHaveBeenNthCalledWith(1, { institution: 'institution-1' });
		expect(queryBuilder.andWhere).toHaveBeenCalledTimes(2);
		expect(queryBuilder.select).not.toHaveBeenCalled();
		expect(queryBuilder.orderBy).toHaveBeenCalledWith({ 'section.name': 'ASC', 'section.id': 'ASC' });
		expect(queryBuilder.limit).toHaveBeenCalledWith(20);
		expect(queryBuilder.offset).toHaveBeenCalledWith(40);
		expect(queryBuilder.getResultAndCount).toHaveBeenCalledTimes(1);
		expect(result).toEqual({ sectionList: [section], totalItemCount: 37, availableCountBySectionId: new Map([[section.id, 2]]) });
		expect(queryBuilder.andWhere.mock.calls[1][0]).toContain('course.name');
		expect(queryBuilder.andWhere.mock.calls[1][0]).toContain('instructor.name');
	});

	it('lists an institution’s sections when no search term is provided', async () => {
		const result = await query.execute(undefined, 20, 0, 'institution-1');

		expect(queryBuilder.andWhere).toHaveBeenCalledTimes(1);
		expect(queryBuilder.andWhere).toHaveBeenCalledWith({ institution: 'institution-1' });
		expect(queryBuilder.getResultAndCount).toHaveBeenCalledTimes(1);
		expect(result).toEqual({ sectionList: [section], totalItemCount: 37, availableCountBySectionId: new Map([[section.id, 2]]) });
	});
});
