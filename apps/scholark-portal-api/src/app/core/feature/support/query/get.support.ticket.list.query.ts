import { FilterQuery, raw } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../model/support.ticket.entity';
import { SupportTicketRepository, type TicketSort } from '../repository/support.ticket.repository';

export interface GetSupportTicketListQueryData {
	sort?: TicketSort;
	category?: SupportTicketCategory;
	queue?: 'needs-reply' | 'urgent';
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

	constructor(private readonly supportTicketRepository: SupportTicketRepository) {}

	async executeForRequester(
		requesterId: string,
		data: { limit?: number; offset?: number } = {},
	): Promise<GetSupportTicketListQueryResult> {
		const [itemList, total] = await this.supportTicketRepository.findRequesterPage(
			requesterId,
			Math.min(Math.max(data.limit ?? 20, 1), 50),
			Math.max(data.offset ?? 0, 0),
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
		if (data.queue === 'urgent' || data.urgency) {
			where.urgency = data.queue === 'urgent' ? SupportTicketUrgency.HIGH : data.urgency;
		}
		if (data.queue === 'needs-reply' || data.queue === 'urgent') {
			where.status = data.status && data.status !== SupportTicketStatus.RESOLVED
				? data.status
				: { $ne: SupportTicketStatus.RESOLVED };
		}
		if (data.queue === 'needs-reply') {
			Object.assign(where, {
				[raw((alias) => `(
				select message.author_id
				from support_message message
				where message.ticket_id = ${alias}.id and message.visibility = 'public'
				order by message.created_at desc nulls last, message.id desc
				limit 1
			) = ${alias}.requester_id`)]: [],
			});
		}

		const query = data.q?.trim();
		if (query) {
			const searchPattern = `%${query}%`;
			where.$or = [
				{ subject: { $ilike: searchPattern } },
				{ requester: { email: { $ilike: searchPattern } } },
				{ requester: { firstName: { $ilike: searchPattern } } },
				{ requester: { lastName: { $ilike: searchPattern } } },
				{ [raw((alias) => `cast(${alias}.id as text)`)]: { $like: `${query.toLowerCase()}%` } },
			];
		}

		const [itemList, total] = await this.supportTicketRepository.findAdminPage(
			where,
			Math.min(Math.max(data.limit ?? 50, 1), 100),
			Math.max(data.offset ?? 0, 0),
			data.sort,
		);
		return { itemList, total };
	}

}