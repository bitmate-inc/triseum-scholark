import { SupportMessage } from '../model/support.message.entity';
import { SupportTicket } from '../model/support.ticket.entity';
import { SupportTicketEvent } from '../model/support.ticket.event.entity';
import { SupportMessageRepository } from '../repository/support.message.repository';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { GetSupportTicketQuery } from './get.support.ticket.query';

describe(GetSupportTicketQuery.name, () => {
	const ticket = { id: 'ticket-id' } as SupportTicket;
	const findForRequester = jest.fn();
	const findForAdmin = jest.fn();
	const findPublicByTicket = jest.fn();
	const findAllMessagesByTicket = jest.fn();
	const findAllEventsByTicket = jest.fn();
	const ticketRepository = { findForAdmin, findForRequester } as unknown as SupportTicketRepository;
	const messageRepository = {
		findAllByTicket: findAllMessagesByTicket,
		findPublicByTicket,
	} as unknown as SupportMessageRepository;
	const eventRepository = { findAllByTicket: findAllEventsByTicket } as unknown as SupportTicketEventRepository;
	const query = new GetSupportTicketQuery(ticketRepository, messageRepository, eventRepository);

	beforeEach(() => {
		findForAdmin.mockReset();
		findForRequester.mockReset();
		findPublicByTicket.mockReset();
		findAllMessagesByTicket.mockReset();
		findAllEventsByTicket.mockReset();
	});

	it('scopes requester detail to the owner and selects public messages only', async () => {
		findForRequester.mockResolvedValue(ticket);
		findPublicByTicket.mockResolvedValue([]);

		await query.executeForRequester(ticket.id!, 'requester-id');

		expect(findForRequester).toHaveBeenCalledWith(ticket.id, 'requester-id');
		expect(findPublicByTicket).toHaveBeenCalledWith(ticket.id);
		expect(findAllMessagesByTicket).not.toHaveBeenCalled();
	});

	it('includes private messages only in the Admin detail query', async () => {
		findForAdmin.mockResolvedValue(ticket);
		findAllMessagesByTicket.mockResolvedValue([] as SupportMessage[]);
		findAllEventsByTicket.mockResolvedValue([] as SupportTicketEvent[]);

		await query.executeForAdmin(ticket.id!);

		expect(findForAdmin).toHaveBeenCalledWith(ticket.id);
		expect(findAllMessagesByTicket).toHaveBeenCalledWith(ticket.id);
		expect(findAllEventsByTicket).toHaveBeenCalledWith(ticket.id);
		expect(findPublicByTicket).not.toHaveBeenCalled();
	});
});