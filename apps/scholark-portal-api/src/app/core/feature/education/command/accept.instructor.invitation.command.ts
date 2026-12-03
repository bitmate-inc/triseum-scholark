import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { BCryptPasswordEncoder } from '../../../../../lib/security/encoder/bcrypt.password-encoder';
import { AccountIdentityRepository } from '../../account/repository/account.identity.repository';
import { UserStatus } from '../../user/model/user.entity';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { InstructorInvitation } from '../model/instructor.invitation.entity';
import { InstructorInvitationRepository } from '../repository/instructor.invitation.repository';
import { InstructorRepository } from '../repository/instructor.repository';
import { InstructorUserRepository } from '../repository/instructor.user.repository';

export interface AcceptInstructorInvitationResult {
	accountCreated: boolean;
	email: string;
	instructorName: string;
}

@Injectable()
export class AcceptInstructorInvitationCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly invitationRepository: InstructorInvitationRepository,
		private readonly instructorUserRepository: InstructorUserRepository,
		private readonly userRepository: UserEntityRepository,
		private readonly accountIdentityRepository: AccountIdentityRepository,
		private readonly passwordEncoder: BCryptPasswordEncoder,
		private readonly instructorRepository: InstructorRepository,
	) {}

	async execute(data: {
		firstName?: string;
		lastName?: string;
		password?: string;
		token: string;
	}): Promise<AcceptInstructorInvitationResult> {
		const tokenHash = InstructorInvitation.hashTokenValue(data.token);

		return this.unitOfWork.transactional(async () => {
			const candidate = await this.invitationRepository.findOneBy({ tokenHash });
			const instructor = candidate && await this.instructorRepository.findOneBy(
				{ id: candidate.instructor.id }, { lockMode: LockMode.PESSIMISTIC_WRITE },
			);
			const invitation = instructor && await this.invitationRepository.findByTokenForUpdate(tokenHash);
			if (!invitation || !invitation.isActive(new Date())) {
				throw new NotFoundException('This instructor invitation is invalid or expired.');
			}

			let user = await this.userRepository.findOneBy({ email: invitation.email });
			const accountCreated = !user;
			if (!user) {
				if (!data.password) {
					throw new BadRequestException('A password is required to create an account.');
				}

				const passwordHash = await this.passwordEncoder.encode(data.password);
				user = this.userRepository.create({
					email: invitation.email,
					firstName: data.firstName?.trim() || undefined,
					lastName: data.lastName?.trim() || undefined,
					status: UserStatus.ACTIVE,
				});
				await this.userRepository.save(user);
				await this.accountIdentityRepository.createLocalIdentity({
					email: invitation.email,
					passwordHash,
					user,
				});
			} else if (!user.isActive()) {
				user.status = UserStatus.ACTIVE;
				await this.userRepository.save(user);
			}

			const userLink = accountCreated
				? undefined
				: await this.instructorUserRepository.findByUserId(user.id!);
			if (userLink && userLink.instructor.id !== invitation.instructor.id) {
				throw new ConflictException('This account is already linked to another instructor.');
			}

			const instructorLink = await this.instructorUserRepository.findByInstructorId(invitation.instructor.id!);
			if (instructorLink && instructorLink.user.id !== user.id) {
				throw new ConflictException('This instructor is already linked to another account.');
			}
			if (!userLink && !instructorLink) {
				await this.instructorUserRepository.save(this.instructorUserRepository.create({
					instructor: invitation.instructor,
					user,
				}));
			}

			invitation.accept(new Date());
			await this.invitationRepository.save(invitation);

			return {
				accountCreated,
				email: invitation.email,
				instructorName: invitation.instructor.name,
			};
		});
	}

}