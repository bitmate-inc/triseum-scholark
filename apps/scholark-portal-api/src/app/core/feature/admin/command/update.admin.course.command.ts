import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { Course, type CourseType } from '../../education/model/course.entity';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { CourseRepository } from '../../education/repository/course.repository';
import { InstitutionRepository } from '../../education/repository/institution.repository';
import { SectionRepository } from '../../education/repository/section.repository';

export interface UpdateAdminCourseCommandData {
	courseType?: CourseType;
	description?: string;
	institutionId?: string;
	name?: string;
	code?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
}

@Injectable()
export class UpdateAdminCourseCommand {

	constructor(
		private readonly courseRepository: CourseRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly sectionRepository: SectionRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	execute(id: string, data: UpdateAdminCourseCommandData): Promise<Course> {
		return this.unitOfWork.transactional(() => this.executeTransactional(id, data));
	}

	private async executeTransactional(id: string, data: UpdateAdminCourseCommandData): Promise<Course> {
		if (Object.keys(data).length === 0) {
			throw new BadRequestException('At least one course field must be provided.');
		}

		const course = await this.courseRepository.findOneBy({ id }, { lockMode: LockMode.PESSIMISTIC_WRITE, relations: { institution: true } });
		if (!course) {
			throw new NotFoundException('Course not found.');
		}

		const institution = await this.institutionRepository.findOneBy(
			{ id: data.institutionId ?? course.institution.id },
			{ lockMode: LockMode.PESSIMISTIC_READ, refresh: true },
		);
		if (!institution) {
			throw new NotFoundException('Institution not found.');
		}

		const nextStatus = data.status ?? course.status;
		if (nextStatus === EducationCatalogStatus.ACTIVE && institution.status !== EducationCatalogStatus.ACTIVE) {
			throw new ConflictException('An active course must belong to an active institution.');
		}

		if (institution.id !== course.institution.id || nextStatus === EducationCatalogStatus.INACTIVE) {
			const sectionList = await this.sectionRepository.findBy({ courseList: id });
			const affectedSectionList = sectionList.filter((section) =>
				section.institution.id !== institution.id || section.status === EducationCatalogStatus.ACTIVE,
			);
			if (affectedSectionList.length) {
				const sectionIdList = affectedSectionList.map(({ id }) => id);
				throw new ConflictException(`Course change conflicts with sections ${sectionIdList.join(', ')}.`);
			}
		}

		const nextSlug = data.slug?.trim();
		if (nextSlug) {
			const existingCourse = await this.courseRepository.findOneBy({ slug: nextSlug });
			if (existingCourse && existingCourse.id !== id) {
				throw new ConflictException('A course with this slug already exists.');
			}
			course.slug = nextSlug;
		}

		const nextCode = data.code?.trim() ?? course.code;
		if (nextCode !== course.code || institution.id !== course.institution.id) {
			const existingCourse = await this.courseRepository.findOneBy({ institution: institution.id, code: nextCode });
			if (existingCourse && existingCourse.id !== id) {
				throw new ConflictException('A course with this code already exists for this institution.');
			}
		}

		if (typeof data.name !== 'undefined') {
			course.name = data.name.trim();
		}
		course.code = nextCode;
		course.courseType = data.courseType ?? course.courseType;
		course.institution = institution;
		if (typeof data.summary !== 'undefined') {
			course.summary = data.summary.trim() || undefined;
		}
		if (typeof data.description !== 'undefined') {
			course.description = data.description.trim() || undefined;
		}
		course.status = nextStatus;

		await this.courseRepository.save(course);
		return course;
	}

}