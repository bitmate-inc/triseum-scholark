import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { InstructorUser } from '../model/instructor.user.entity';
import { Section } from '../model/section.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import { getListingCounts } from './get.instructor.listing.counts';
import type { GetInstructorSectionListResult } from './get.instructor.portal.query';

@Injectable()
export class GetInstructorSectionListQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string, options: {
		page?: { limit: number; offset: number };
		search?: string;
		term?: 'all' | 'current' | 'upcoming' | 'previous';
		sectionId?: string;
	} = {}): Promise<GetInstructorSectionListResult> {
		const instructorUser = await this.entityManager.findOne(
			InstructorUser,
			{ user: userId },
			{ populate: ['instructor'] },
		);
		if (!instructorUser) {
			return { sectionList: [], sectionGameListingList: [], totalItemCount: options.page ? 0 : undefined };
		}

		const query = this.entityManager.createQueryBuilder(Section, 'section')
			.leftJoinAndSelect('section.institution', 'institution')
			.leftJoinAndSelect('section.courseList', 'course')
			.where({ instructorList: instructorUser.instructor.id! })
			.orderBy({ name: 'ASC', id: 'ASC' });
		if (options.sectionId) {
			query.andWhere({ id: options.sectionId });
		}
		const search = options.search?.trim();
		if (search) {
			query.andWhere(`(
				strpos(lower(section.name), lower(?)) > 0 OR strpos(lower(institution.name), lower(?)) > 0
				OR EXISTS (
					SELECT 1 FROM section_course_list AS link
					JOIN course ON course.id = link.course_id
					WHERE link.section_id = section.id AND strpos(lower(course.name), lower(?)) > 0
				) OR EXISTS (
					SELECT 1 FROM section_game_listing AS listing
					JOIN game_version AS version ON version.id = listing.game_version_id
					JOIN game ON game.id = version.game_id
					WHERE listing.section_id = section.id AND strpos(lower(game.title), lower(?)) > 0
				)
			)`, [search, search, search, search]);
		}
		const now = new Date();
		const current = `EXISTS (SELECT 1 FROM section_game_listing AS listing
			WHERE listing.section_id = section.id AND listing.start_at <= ? AND listing.end_at > ?)`;
		const upcoming = `EXISTS (SELECT 1 FROM section_game_listing AS listing
			WHERE listing.section_id = section.id AND listing.start_at > ?)`;
		if (options.term === 'current') query.andWhere(current, [now, now]);
		if (options.term === 'upcoming') query.andWhere(`NOT ${current} AND ${upcoming}`, [now, now, now]);
		if (options.term === 'previous') query.andWhere(`NOT ${current} AND NOT ${upcoming}`, [now, now, now]);

		if (options.page) query.limit(options.page.limit).offset(options.page.offset);
		const [sectionList, totalItemCount] = options.page
			? await query.getResultAndCount()
			: [await query.getResultList(), undefined];
		const sectionIdList = sectionList.map(({ id }) => id!);
		const sectionGameListingList = sectionIdList.length === 0
			? []
			: await this.entityManager.find(
				SectionGameListing,
				{ section: { $in: sectionIdList } },
				{ populate: ['section', 'gameVersion.game', 'customization'], orderBy: { createdAt: 'ASC' } },
			);

		const countByListingId = await getListingCounts(this.entityManager, sectionGameListingList.map(({ id }) => id!), now);
		return { sectionList, sectionGameListingList, countByListingId, totalItemCount };
	}

}
