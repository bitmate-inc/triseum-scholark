import { LockMode } from '@mikro-orm/core';
import {
	ConflictException,
	Inject,
	Injectable,
	NotFoundException,
	ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Transporter } from 'nodemailer';

import accountConfig from '../../../../../config/account';
import authConfig from '../../../../../config/auth';
import nodemailerConfig from '../../../../../config/nodemailer';
import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { MailerClient } from '../../../infrastructure/nodemailer/nodemailer.module';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { InstructorInvitation } from '../model/instructor.invitation.entity';
import { InstructorInvitationRepository } from '../repository/instructor.invitation.repository';
import { InstructorRepository } from '../repository/instructor.repository';
import { InstructorUserRepository } from '../repository/instructor.user.repository';

export interface CreateInstructorInvitationResult {
	email: string;
	expiresAt: Date;
	invitationUrl?: string;
	instructorName: string;
}

@Injectable()
export class CreateInstructorInvitationCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly invitationRepository: InstructorInvitationRepository,
		private readonly instructorUserRepository: InstructorUserRepository,
		private readonly userRepository: UserEntityRepository,
		private readonly instructorRepository: InstructorRepository,
		@Inject(authConfig.KEY) private readonly authConfiguration: ConfigType<typeof authConfig>,
		@Inject(accountConfig.KEY) private readonly accountConfiguration: ConfigType<typeof accountConfig>,
		@Inject(nodemailerConfig.KEY) private readonly mailerConfiguration: ConfigType<typeof nodemailerConfig>,
		@Inject(MailerClient()) private readonly mailer: Transporter,
	) {}

	async execute(data: {
		email: string;
		instructorId: string;
		invitedByUserId: string;
	}): Promise<CreateInstructorInvitationResult> {
		const email = data.email.trim().toLowerCase();
		const now = new Date();
		const tokenValue = InstructorInvitation.createTokenValue();
		const invitationUrl = this.getInvitationUrl(tokenValue);
		const expiresAt = new Date(now.getTime() + this.authConfiguration.tokenTtlSeconds * 1000);

		const result = await this.unitOfWork.transactional(async () => {
			const instructor = await this.instructorRepository.findOneBy({ id: data.instructorId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!instructor) {
				throw new NotFoundException('Instructor not found.');
			}

			const instructorLink = await this.instructorUserRepository.findByInstructorId(instructor.id!);
			if (instructorLink) {
				throw new ConflictException('This instructor is already linked to an account.');
			}

			const invitedBy = await this.userRepository.findOneBy({ id: data.invitedByUserId });
			if (!invitedBy) {
				throw new NotFoundException('Inviting user not found.');
			}

			const existingUser = await this.userRepository.findOneBy({ email });
			if (existingUser) {
				const existingUserLink = await this.instructorUserRepository.findByUserId(existingUser.id!);
				if (existingUserLink) {
					throw new ConflictException('This account is already linked to an instructor.');
				}
			}

			const existingInvitationList = await this.invitationRepository.findBy({
				acceptedAt: null,
				expiresAt: { $gt: now },
				instructor: instructor.id!,
				revokedAt: null,
			});
			for (const existingInvitation of existingInvitationList) {
				existingInvitation.revoke(now);
			}

			const invitation = InstructorInvitation.create({
				email,
				expiresAt,
				instructor,
				invitedBy,
				tokenHash: InstructorInvitation.hashTokenValue(tokenValue),
			});
			await this.invitationRepository.saveBatch([...existingInvitationList, invitation]);

			return { instructorName: instructor.name, invitation, existingInvitationList };
		});

		try {
			const info = await this.mailer.sendMail({
				from: this.accountConfiguration.confirmEmailFrom,
				subject: 'ScholArk instructor invitation',
				text: `You have been invited to join ScholArk as an instructor for ${result.instructorName}. Accept the invitation: ${invitationUrl}\n\nThis link expires on ${expiresAt.toISOString()}.`,
				to: email,
			});
			if (info?.rejected?.length) throw new Error('Mail rejected');
		} catch {
			const accepted = await this.compensateFailedDelivery(data.instructorId, result.invitation, result.existingInvitationList);
			if (!accepted) {
				throw new ServiceUnavailableException('The invitation email could not be sent. Please resend the invitation.');
			}
		}

		return {
			email,
			expiresAt,
			...(this.mailerConfiguration.jsonTransport ? { invitationUrl } : {}),
			instructorName: result.instructorName,
		};
	}

	private compensateFailedDelivery(
		instructorId: string,
		invitation: InstructorInvitation,
		previousInvitationList: InstructorInvitation[],
	): Promise<boolean> {
		return this.unitOfWork.transactional(async () => {
			// Acceptance and replacement both lock the instructor before the invitation.
			const instructor = await this.instructorRepository.findOneBy({ id: instructorId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!instructor) return false;
			const current = await this.invitationRepository.findByTokenForUpdate(invitation.tokenHash);
			if (!current || current.isRevoked()) return false;
			if (current.isAccepted()) return true;

			current.revoke();
			const restoreList: InstructorInvitation[] = [];
			for (const previous of previousInvitationList) {
				const locked = await this.invitationRepository.findByTokenForUpdate(previous.tokenHash);
				if (locked && !locked.isAccepted() && !locked.isExpired() && locked.revokedAt?.getTime() === previous.revokedAt?.getTime()) {
					locked.revokedAt = undefined;
					restoreList.push(locked);
				}
			}
			await this.invitationRepository.saveBatch([current, ...restoreList]);
			return false;
		});
	}

	private getInvitationUrl(tokenValue: string): string {
		const confirmationUrl = this.accountConfiguration.confirmEmailUrl!;
		const urlValue = this.accountConfiguration.instructorInvitationUrl
			?? confirmationUrl.replace('/auth/confirm-email', '/auth/instructor-invitation');
		const url = new URL(urlValue);
		if (!this.accountConfiguration.instructorInvitationUrl && url.pathname === new URL(confirmationUrl).pathname) {
			throw new Error('Configure AUTH_INSTRUCTOR_INVITATION_URL or use the standard confirmation URL path.');
		}
		url.searchParams.set('token', tokenValue);

		return url.toString();
	}

}