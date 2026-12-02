import {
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

export interface CreateAdminInstructorCommandData {
	sectionIdList?: string[];
	institutionIdList?: string[];
	name: string;
	slug: string;
}

@Injectable()
export class CreateAdminInstructorCommand {

	constructor(
		private readonly sectionRepository: SectionRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly instructorRepository: InstructorRepository,
	) {}

	async execute(data: CreateAdminInstructorCommandData): Promise<Instructor> {
		const slug = data.slug.trim();
		if (await this.instructorRepository.findOneBy({ slug })) {
			throw new ConflictException('An instructor with this slug already exists.');
		}

		const instructor = this.instructorRepository.create({ name: data.name.trim(), slug });
		const [institutionList, sectionList] = await Promise.all([
			this.loadInstitutions(data.institutionIdList ?? []),
			this.loadSections(data.sectionIdList ?? []),
		]);
		for (const institution of institutionList) {
			institution.instructorList.add(instructor);
		}
		for (const section of sectionList) {
			section.instructorList.add(instructor);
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