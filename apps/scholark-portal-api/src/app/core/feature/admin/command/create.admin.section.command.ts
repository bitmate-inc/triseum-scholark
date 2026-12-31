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
import { SectionRepository } from '../../education/repository/section.repository';
import { TaxonomyTerm } from '../../taxonomy/model/taxonomy.term.entity';
import { TaxonomyTermRepository } from '../../taxonomy/repository/taxonomy.term.repository';

export interface CreateAdminSectionCommandData {
	code: string;
	courseIdList: string[];
	description?: string;
	institutionId: string;
	instructorIdList?: string[];
	language: string;
	name: string;
	slug: string;
	summary?: string;
	taxonomyTermIdList?: string[];
}

@Injectable()
export class CreateAdminSectionCommand {

	constructor(
		private readonly sectionRepository: SectionRepository,
		private readonly courseRepository: CourseRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly instructorRepository: InstructorRepository,
		private readonly taxonomyTermRepository: TaxonomyTermRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	execute(data: CreateAdminSectionCommandData): Promise<Section> {
		return this.unitOfWork.transactional(() => this.executeTransactional(data));
	}

	private async executeTransactional(data: CreateAdminSectionCommandData): Promise<Section> {
		if (!data.courseIdList?.length) {
			throw new BadRequestException('Select at least one course for the section.');
		}

		const institution = await this.institutionRepository.findOneBy({ id: data.institutionId }, { lockMode: LockMode.PESSIMISTIC_READ, refresh: true });
		if (!institution) {
			throw new NotFoundException('Institution not found.');
		}
		if (institution.status !== EducationCatalogStatus.ACTIVE) {
			throw new ConflictException('An active section must belong to an active institution.');
		}

		const slug = data.slug.trim();
		const code = data.code.trim();
		if (await this.sectionRepository.findOneBy({ slug })) {
			throw new ConflictException('A section with this slug already exists.');
		}
		if (await this.sectionRepository.findOneBy({ institution: institution.id, code })) {
			throw new ConflictException('A section with this code already exists for this institution.');
		}

		const section = this.sectionRepository.create({
			code,
			description: data.description?.trim() || undefined,
			institution,
			language: data.language.trim(),
			name: data.name.trim(),
			slug,
			status: EducationCatalogStatus.ACTIVE,
			summary: data.summary?.trim() || undefined,
		});
		const { courseList, instructorList, taxonomyTermList } = await this.resolveAssociations(
			data.courseIdList,
			data.instructorIdList ?? [],
			data.taxonomyTermIdList ?? [],
			institution.id!,
			section.status,
		);
		section.courseList.set(courseList);
		section.instructorList.set(instructorList);
		section.taxonomyTermList.set(taxonomyTermList);

		await this.sectionRepository.save(section);

		return section;
	}

	private async resolveAssociations(
		courseIdList: string[],
		instructorIdList: string[],
		taxonomyTermIdList: string[],
		institutionId: string,
		status: EducationCatalogStatus,
	): Promise<{ courseList: Course[]; instructorList: Instructor[]; taxonomyTermList: TaxonomyTerm[] }> {
		const [courseList, instructorList, taxonomyTermList] = await Promise.all([
			this.courseRepository.findForSectionAssignment([...new Set(courseIdList)]),
			this.instructorRepository.findBy({ id: [...new Set(instructorIdList)] }),
			this.taxonomyTermRepository.findBy({ id: [...new Set(taxonomyTermIdList)] }),
		]);
		if (courseList.length !== new Set(courseIdList).size
			|| instructorList.length !== new Set(instructorIdList).size
			|| taxonomyTermList.length !== new Set(taxonomyTermIdList).size) {
			throw new NotFoundException('One or more selected section associations were not found.');
		}
		if (courseList.some((course) => course.institution.id !== institutionId)) {
			throw new ConflictException('Section courses must belong to the selected institution.');
		}
		if (status === EducationCatalogStatus.ACTIVE && courseList.some((course) => course.status !== EducationCatalogStatus.ACTIVE)) {
			throw new ConflictException('An active section can only include active courses.');
		}

		return { courseList, instructorList, taxonomyTermList };
	}

}