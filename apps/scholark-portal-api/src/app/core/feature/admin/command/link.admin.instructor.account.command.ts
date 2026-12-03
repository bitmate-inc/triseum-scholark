import { LockMode } from '@mikro-orm/core';
import {
	ConflictException,
	Injectable,
	NotFoundException,
	UnprocessableEntityException,
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { InstructorUser } from '../../education/model/instructor.user.entity';
import { InstructorRepository } from '../../education/repository/instructor.repository';
import { InstructorUserRepository } from '../../education/repository/instructor.user.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';

@Injectable()
export class LinkAdminInstructorAccountCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly instructorRepository: InstructorRepository,
		private readonly linkRepository: InstructorUserRepository,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(instructorId: string, email: string): Promise<InstructorUser> {
		const normalizedEmail = email.trim().toLowerCase();

		return this.unitOfWork.transactional(async () => {
			const instructor = await this.instructorRepository.findOneBy({ id: instructorId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!instructor) {
				throw new NotFoundException('Instructor not found.');
			}

			const user = await this.userRepository.findOneBy({ email: normalizedEmail }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!user) {
				throw new NotFoundException('An account with this email was not found.');
			}
			if (!user.isActive()) {
				throw new UnprocessableEntityException('The account email must be confirmed before instructor access is linked.');
			}

			const existingUserLink = await this.linkRepository.findByUserId(user.id!);
			if (existingUserLink) {
				if (existingUserLink.instructor.id === instructor.id) {
					return existingUserLink;
				}
				throw new ConflictException('This account is already linked to another instructor.');
			}

			const existingInstructorLink = await this.linkRepository.findByInstructorId(instructor.id!);
			if (existingInstructorLink) {
				throw new ConflictException('This instructor is already linked to another account.');
			}

			return this.linkRepository.save(this.linkRepository.create({ instructor, user }));
		});
	}

}