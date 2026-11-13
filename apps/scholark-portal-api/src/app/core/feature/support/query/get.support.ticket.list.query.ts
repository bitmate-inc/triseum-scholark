import { EntityManager, FilterQuery } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../model/support.ticket.entity';

export interface GetSupportTicketListQueryData {
	category?: SupportTicketCategory;
	q?: string;
	status?: SupportTicketStatus;
	urgency?: SupportTicketUrgency;
	limit?: number;
	offset?: number;
}

export interface GetSupportTicketListQueryResult {
	itemList: SupportTicket[];
	total: number;
}

@Injectable()
export class GetSupportTicketListQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async executeForRequester(
		requesterId: string,
		data: { limit?: number; offset?: number } = {},
	): Promise<GetSupportTicketListQueryResult> {
		const [itemList, total] = await this.entityManager.findAndCount(
			SupportTicket,
			{ requester: requesterId },
			{
				limit: Math.min(Math.max(data.limit ?? 20, 1), 50),
				offset: Math.max(data.offset ?? 0, 0),
				orderBy: { lastActivityAt: 'desc' },
				populate: ['institution', 'course', 'gameVersion.game'],
			},
		);
		return { itemList, total };
	}

	async executeForAdmin(data: GetSupportTicketListQueryData): Promise<GetSupportTicketListQueryResult> {
		const where: FilterQuery<SupportTicket> = {};
		if (data.category) {
			where.category = data.category;
		}
		if (data.status) {
			where.status = data.status;
		}
		if (data.urgency) {
			where.urgency = data.urgency;
		}
		const query = data.q?.trim();
		if (query) {
			const searchPattern = `%${query}%`;
			where.$or = [
				{ subject: { $ilike: searchPattern } },
				{ requester: { email: { $ilike: searchPattern } } },
				{ requester: { firstName: { $ilike: searchPattern } } },
				{ requester: { lastName: { $ilike: searchPattern } } },
			];
		}

		const [itemList, total] = await this.entityManager.findAndCount(SupportTicket, where, {
			limit: Math.min(Math.max(data.limit ?? 50, 1), 100),
			offset: Math.max(data.offset ?? 0, 0),
			orderBy: { lastActivityAt: 'desc' },
			populate: ['requester', 'institution', 'course', 'gameVersion.game'],
		});
		return { itemList, total };
	}

}