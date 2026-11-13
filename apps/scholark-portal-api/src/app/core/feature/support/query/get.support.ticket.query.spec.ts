import { EntityManager } from '@mikro-orm/postgresql';

import { SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicket } from '../model/support.ticket.entity';
import { GetSupportTicketQuery } from './get.support.ticket.query';

describe(GetSupportTicketQuery.name, () => {
	const ticket = { id: 'ticket-id' } as SupportTicket;
	const findOne = jest.fn();
	const find = jest.fn();
	const entityManager = { find, findOne } as unknown as EntityManager;
	const query = new GetSupportTicketQuery(entityManager);

	beforeEach(() => {
		find.mockReset();
		findOne.mockReset();
	});

	it('scopes requester detail to the owner and selects public messages only', async () => {
		findOne.mockResolvedValue(ticket);
		find.mockResolvedValue([]);

		await query.executeForRequester(ticket.id!, 'requester-id');

		expect(findOne).toHaveBeenCalledWith(
			SupportTicket,
			{ id: ticket.id, requester: 'requester-id' },
			expect.objectContaining({ populate: expect.any(Array) }),
		);
		expect(find).toHaveBeenCalledWith(
			expect.anything(),
			{ ticket: ticket.id, visibility: SupportMessageVisibility.PUBLIC },
			expect.anything(),
		);
	});

	it('includes private messages only in the Admin detail query', async () => {
		findOne.mockResolvedValue(ticket);
		find.mockResolvedValue([]);

		await query.executeForAdmin(ticket.id!);

		expect(find).toHaveBeenCalledWith(expect.anything(), { ticket: ticket.id }, expect.anything());
	});
});