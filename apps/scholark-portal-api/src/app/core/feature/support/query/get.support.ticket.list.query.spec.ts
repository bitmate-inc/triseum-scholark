import { EntityManager } from '@mikro-orm/postgresql';

import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketUrgency,
} from '../model/support.ticket.entity';
import { GetSupportTicketListQuery } from './get.support.ticket.list.query';

describe(GetSupportTicketListQuery.name, () => {
	const findAndCount = jest.fn().mockResolvedValue([[], 0]);
	const entityManager = { findAndCount } as unknown as EntityManager;
	const query = new GetSupportTicketListQuery(entityManager);

	beforeEach(() => {
		findAndCount.mockClear();
	});

	it('searches subject and requester name/email while preserving category and urgency filters', async () => {
		await query.executeForAdmin({
			category: SupportTicketCategory.GENERAL,
			q: ' Avery ',
			urgency: SupportTicketUrgency.HIGH,
		});

		const [entity, where] = findAndCount.mock.calls[0];
		expect(entity).toBe(SupportTicket);
		expect(where).toEqual({
			category: SupportTicketCategory.GENERAL,
			urgency: SupportTicketUrgency.HIGH,
			$or: [
				{ subject: { $ilike: '%Avery%' } },
				{ requester: { email: { $ilike: '%Avery%' } } },
				{ requester: { firstName: { $ilike: '%Avery%' } } },
				{ requester: { lastName: { $ilike: '%Avery%' } } },
			],
		});
	});

	it('returns the requested requester page and total count', async () => {
		const itemList = [{ id: 'ticket-21' }] as SupportTicket[];
		findAndCount.mockResolvedValueOnce([itemList, 42]);

		await expect(query.executeForRequester('requester-id', { limit: 20, offset: 40 })).resolves.toEqual({
			itemList,
			total: 42,
		});
		expect(findAndCount).toHaveBeenCalledWith(
			SupportTicket,
			{ requester: 'requester-id' },
			expect.objectContaining({ limit: 20, offset: 40 }),
		);
	});
});