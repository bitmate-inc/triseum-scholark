import { LockMode } from '@mikro-orm/core';
import {
	Injectable,
	NotFoundException,
	UnprocessableEntityException,
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { PublisherMember } from '../../publisher/model/publisher.member.entity';
import { PublisherMemberRepository } from '../../publisher/repository/publisher.member.repository';
import { PublisherRepository } from '../../publisher/repository/publisher.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';

@Injectable()
export class LinkAdminPublisherMemberCommand {

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly publisherRepository: PublisherRepository,
		private readonly linkRepository: PublisherMemberRepository,
		private readonly userRepository: UserEntityRepository,
	) {}

	async execute(publisherId: string, email: string): Promise<PublisherMember> {
		const normalizedEmail = email.trim().toLowerCase();

		return this.unitOfWork.transactional(async () => {
			const publisher = await this.publisherRepository.findOneBy({ id: publisherId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!publisher) {
				throw new NotFoundException('Publisher not found.');
			}

			const user = await this.userRepository.findOneBy({ email: normalizedEmail }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!user) {
				throw new NotFoundException('An account with this email was not found.');
			}
			if (!user.isActive()) {
				throw new UnprocessableEntityException('The account email must be confirmed before publisher access is linked.');
			}

			const existingMember = await this.linkRepository.findOneBy({ publisher: publisher.id!, user: user.id! });
			if (existingMember) {
				return existingMember;
			}

			return this.linkRepository.save(this.linkRepository.create({ publisher, user }));
		});
	}

}