import { SupportTicketCategory, SupportTicketUrgency } from '../model/support.ticket.entity';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { GetSupportTicketListQuery } from './get.support.ticket.list.query';

describe(GetSupportTicketListQuery.name, () => {
	const findAdminPage = jest.fn().mockResolvedValue([[], 0]);
	const findRequesterPage = jest.fn().mockResolvedValue([[], 0]);
	const supportTicketRepository = { findAdminPage, findRequesterPage } as unknown as SupportTicketRepository;
	const query = new GetSupportTicketListQuery(supportTicketRepository);

	beforeEach(() => {
		findAdminPage.mockReset();
		findRequesterPage.mockReset();
		findAdminPage.mockResolvedValue([[], 0]);
		findRequesterPage.mockResolvedValue([[], 0]);
	});

	it('searches subject and requester name/email while preserving category and urgency filters', async () => {
		await query.executeForAdmin({
			category: SupportTicketCategory.GENERAL,
			q: ' Avery ',
			urgency: SupportTicketUrgency.HIGH,
		});

		const [where] = findAdminPage.mock.calls[0];
		expect(where).toEqual({
			category: SupportTicketCategory.GENERAL,
			urgency: SupportTicketUrgency.HIGH,
			$or: [
				{ subject: { $ilike: '%Avery%' } },
				{ requester: { email: { $ilike: '%Avery%' } } },
				{ requester: { firstName: { $ilike: '%Avery%' } } },
				{ requester: { lastName: { $ilike: '%Avery%' } } },
				expect.any(Object),
			],
		});
		const reference = where.$or[4];
		const [key] = Object.getOwnPropertySymbols(reference);
		expect(key.description).toContain('id as text');
		expect(reference[key]).toEqual({ $like: 'avery%' });
	});

	it('forwards the admin sort and pagination with the urgent queue filter', async () => {
		await query.executeForAdmin({ queue: 'urgent', sort: 'urgency-desc', limit: 25, offset: 50 });
		expect(findAdminPage).toHaveBeenCalledWith(
			expect.objectContaining({ urgency: SupportTicketUrgency.HIGH }), 25, 50, 'urgency-desc',
		);
	});

	it('returns the requested requester page and total count', async () => {
		const itemList = [{ id: 'ticket-21' }];
		findRequesterPage.mockResolvedValueOnce([itemList, 42]);

		await expect(query.executeForRequester('requester-id', { limit: 20, offset: 40 })).resolves.toEqual({
			itemList,
			total: 42,
		});
		expect(findRequesterPage).toHaveBeenCalledWith('requester-id', 20, 40);
	});
});