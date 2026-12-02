import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { Institution } from '../../education/model/institution.entity';
import { Instructor } from '../../education/model/instructor.entity';
import { Section } from '../../education/model/section.entity';
import { InstitutionRepository } from '../../education/repository/institution.repository';
import { InstructorRepository } from '../../education/repository/instructor.repository';
import { SectionRepository } from '../../education/repository/section.repository';

export interface UpdateAdminInstructorCommandData {
	sectionIdList?: string[];
	institutionIdList?: string[];
	name?: string;
	slug?: string;
}

@Injectable()
export class UpdateAdminInstructorCommand {

	constructor(
		private readonly sectionRepository: SectionRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly instructorRepository: InstructorRepository,
	) {}

	async execute(id: string, data: UpdateAdminInstructorCommandData): Promise<Instructor> {
		if (Object.keys(data).length === 0) {
			throw new BadRequestException('At least one instructor field must be provided.');
		}

		const instructor = await this.instructorRepository.findOneBy({ id });
		if (!instructor) {
			throw new NotFoundException('Instructor not found.');
		}

		if (typeof data.slug !== 'undefined') {
			const slug = data.slug.trim();
			const existingInstructor = await this.instructorRepository.findOneBy({ slug });
			if (existingInstructor && existingInstructor.id !== id) {
				throw new ConflictException('An instructor with this slug already exists.');
			}
			instructor.slug = slug;
		}
		if (typeof data.name !== 'undefined') {
			instructor.name = data.name.trim();
		}

		const [currentInstitutionList, currentSectionList, nextInstitutionList, nextSectionList] = await Promise.all([
			data.institutionIdList ? this.institutionRepository.findBy({ instructorList: id }, { relations: { instructorList: true } }) : [],
			data.sectionIdList ? this.sectionRepository.findBy({ instructorList: id }, { relations: { instructorList: true } }) : [],
			data.institutionIdList ? this.loadInstitutions(data.institutionIdList) : [],
			data.sectionIdList ? this.loadSections(data.sectionIdList) : [],
		]);

		if (data.institutionIdList) {
			for (const institution of currentInstitutionList) {
				if (!nextInstitutionList.some((nextInstitution) => nextInstitution.id === institution.id)) {
					institution.instructorList.remove(instructor);
				}
			}
			for (const institution of nextInstitutionList) {
				institution.instructorList.add(instructor);
			}
		}
		if (data.sectionIdList) {
			for (const section of currentSectionList) {
				if (!nextSectionList.some((nextSection) => nextSection.id === section.id)) {
					section.instructorList.remove(instructor);
				}
			}
			for (const section of nextSectionList) {
				section.instructorList.add(instructor);
			}
		}

		await this.instructorRepository.save(instructor);
		return instructor;
	}

	private async loadInstitutions(idList: string[]): Promise<Institution[]> {
		const uniqueIdList = [...new Set(idList)];
		const institutionList = await this.institutionRepository.findBy(
			{ id: uniqueIdList },
			{ relations: { instructorList: true } },
		);
		if (institutionList.length !== uniqueIdList.length) {
			throw new NotFoundException('One or more selected institutions were not found.');
		}
		return institutionList;
	}

	private async loadSections(idList: string[]): Promise<Section[]> {
		const uniqueIdList = [...new Set(idList)];
		const sectionList = await this.sectionRepository.findBy(
			{ id: uniqueIdList },
			{ relations: { instructorList: true } },
		);
		if (sectionList.length !== uniqueIdList.length) {
			throw new NotFoundException('One or more selected sections were not found.');
		}
		return sectionList;
	}

}