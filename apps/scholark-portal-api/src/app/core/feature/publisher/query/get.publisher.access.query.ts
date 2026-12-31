import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { PublisherMember } from '../model/publisher.member.entity';

@Injectable()
export class GetPublisherAccessQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(userId: string): Promise<boolean> {
		const memberCount = await this.entityManager.count(PublisherMember, { user: userId });
		return memberCount > 0;
	}

}
