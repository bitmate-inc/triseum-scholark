import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { Course } from '../../education/model/course.entity';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { Instructor } from '../../education/model/instructor.entity';
import { Section } from '../../education/model/section.entity';
import { CourseRepository } from '../../education/repository/course.repository';
import { InstitutionRepository } from '../../education/repository/institution.repository';
import { InstructorRepository } from '../../education/repository/instructor.repository';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { SectionRepository } from '../../education/repository/section.repository';
import { TaxonomyTerm } from '../../taxonomy/model/taxonomy.term.entity';
import { TaxonomyTermRepository } from '../../taxonomy/repository/taxonomy.term.repository';

export interface UpdateAdminSectionCommandData {
	code?: string;
	courseIdList?: string[];
	description?: string;
	institutionId?: string;
	instructorIdList?: string[];
	language?: string;
	name?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
	taxonomyTermIdList?: string[];
}

@Injectable()
export class UpdateAdminSectionCommand {

	constructor(
		private readonly sectionRepository: SectionRepository,
		private readonly courseRepository: CourseRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly instructorRepository: InstructorRepository,
		private readonly taxonomyTermRepository: TaxonomyTermRepository,
		private readonly listingRepository: SectionGameListingRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	execute(id: string, data: UpdateAdminSectionCommandData): Promise<Section> {
		return this.unitOfWork.transactional(() => this.executeTransactional(id, data));
	}

	private async executeTransactional(id: string, data: UpdateAdminSectionCommandData): Promise<Section> {
		if (Object.keys(data).length === 0) {
			throw new BadRequestException('At least one section field must be provided.');
		}

		const section = await this.sectionRepository.findOneBy(
			{ id },
			{ lockMode: LockMode.PESSIMISTIC_WRITE, relations: { institution: true, courseList: true, instructorList: true, taxonomyTermList: true } },
		);
		if (!section) {
			throw new NotFoundException('Section not found.');
		}

		const institution = await this.institutionRepository.findOneBy(
			{ id: data.institutionId ?? section.institution.id },
			{ lockMode: LockMode.PESSIMISTIC_READ, refresh: true },
		);
		if (!institution) {
			throw new NotFoundException('Institution not found.');
		}

		const nextStatus = data.status ?? section.status;
		if (nextStatus === EducationCatalogStatus.ACTIVE && institution.status !== EducationCatalogStatus.ACTIVE) {
			throw new ConflictException('An active section must belong to an active institution.');
		}

		const nextSlug = data.slug?.trim();
		if (nextSlug) {
			const existingSection = await this.sectionRepository.findOneBy({ slug: nextSlug });
			if (existingSection && existingSection.id !== id) {
				throw new ConflictException('A section with this slug already exists.');
			}
			section.slug = nextSlug;
		}

		const nextCode = data.code?.trim() ?? section.code;
		if (nextCode !== section.code || institution.id !== section.institution.id) {
			const existingSection = await this.sectionRepository.findOneBy({ institution: institution.id, code: nextCode });
			if (existingSection && existingSection.id !== id) {
				throw new ConflictException('A section with this code already exists for this institution.');
			}
		}

		const courseIdList = data.courseIdList === undefined
			? section.courseList.getItems().map((course) => course.id!)
			: data.courseIdList;
		if (!courseIdList?.length) {
			throw new BadRequestException('Select at least one course for the section.');
		}
		const instructorIdList = data.instructorIdList;
		const taxonomyTermIdList = data.taxonomyTermIdList;
		const [courseList, instructorList, taxonomyTermList] = await Promise.all([
			this.resolveCourses(courseIdList, institution.id!, nextStatus),
			instructorIdList ? this.resolveInstructors(instructorIdList) : undefined,
			taxonomyTermIdList ? this.resolveTaxonomyTerms(taxonomyTermIdList) : undefined,
		]);

		if (institution.id !== section.institution.id || data.courseIdList) {
			const listingList = await this.listingRepository.findBy({ section: id });
			const affectedListingList = listingList.filter((listing) =>
				institution.id !== section.institution.id || (listing.course && !courseIdList.includes(listing.course.id!)),
			);
			if (affectedListingList.length) {
				const listingIdList = affectedListingList.map(({ id }) => id);
				throw new ConflictException(`Section change conflicts with game listings ${listingIdList.join(', ')}.`);
			}
		}

		if (typeof data.name !== 'undefined') {
			section.name = data.name.trim();
		}
		if (typeof data.language !== 'undefined') {
			section.language = data.language.trim();
		}
		section.code = nextCode;
		section.institution = institution;
		if (typeof data.summary !== 'undefined') {
			section.summary = data.summary.trim() || undefined;
		}
		if (typeof data.description !== 'undefined') {
			section.description = data.description.trim() || undefined;
		}
		section.status = nextStatus;
		if (data.courseIdList) {
			section.courseList.set(courseList);
		}
		if (instructorList) {
			section.instructorList.set(instructorList);
		}
		if (taxonomyTermList) {
			section.taxonomyTermList.set(taxonomyTermList);
		}

		await this.sectionRepository.save(section);
		return section;
	}

	private async resolveCourses(
		idList: string[],
		institutionId: string,
		status: EducationCatalogStatus,
	): Promise<Course[]> {
		const uniqueIdList = [...new Set(idList)];
		const courseList = await this.courseRepository.findForSectionAssignment(uniqueIdList);
		if (courseList.length !== uniqueIdList.length) {
			throw new NotFoundException('One or more selected courses were not found.');
		}
		if (courseList.some((course) => course.institution.id !== institutionId)) {
			throw new ConflictException('Section courses must belong to the selected institution.');
		}
		if (status === EducationCatalogStatus.ACTIVE && courseList.some((course) => course.status !== EducationCatalogStatus.ACTIVE)) {
			throw new ConflictException('An active section can only include active courses.');
		}
		return courseList;
	}

	private async resolveInstructors(idList: string[]): Promise<Instructor[]> {
		const uniqueIdList = [...new Set(idList)];
		const instructorList = await this.instructorRepository.findBy({ id: uniqueIdList });
		if (instructorList.length !== uniqueIdList.length) {
			throw new NotFoundException('One or more selected instructors were not found.');
		}
		return instructorList;
	}

	private async resolveTaxonomyTerms(idList: string[]): Promise<TaxonomyTerm[]> {
		const uniqueIdList = [...new Set(idList)];
		const taxonomyTermList = await this.taxonomyTermRepository.findBy({ id: uniqueIdList });
		if (taxonomyTermList.length !== uniqueIdList.length) {
			throw new NotFoundException('One or more selected taxonomy terms were not found.');
		}
		return taxonomyTermList;
	}

}