import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportMessageRepository } from '../repository/support.message.repository';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { AddSupportTicketMessageCommand } from './add.support.ticket.message.command';

describe(AddSupportTicketMessageCommand.name, () => {
	const requester = { id: 'requester-id' };
	const admin = { id: 'admin-id' };
	const ticket = { id: 'ticket-id', requester, status: SupportTicketStatus.IN_PROGRESS };
	const findForUpdate = jest.fn();
	const findUser = jest.fn();
	const createMessage = jest.fn((data) => ({ ...data }));
	const createEvent = jest.fn((data) => ({ ...data }));
	const saveTicket = jest.fn();
	const saveMessage = jest.fn();
	const saveEvent = jest.fn();
	const transactional = jest.fn(async (work: () => Promise<unknown>) => work());
	const unitOfWork = { transactional } as unknown as MikroOrmUnitOfWork;
	const command = new AddSupportTicketMessageCommand(
		unitOfWork,
		{ findForUpdate, save: saveTicket } as unknown as SupportTicketRepository,
		{ create: createMessage, save: saveMessage } as unknown as SupportMessageRepository,
		{ create: createEvent, save: saveEvent } as unknown as SupportTicketEventRepository,
		{ findOneBy: findUser } as unknown as UserEntityRepository,
	);

	beforeEach(() => {
		findForUpdate.mockReset();
		findUser.mockReset();
		createMessage.mockClear();
		createEvent.mockClear();
		saveTicket.mockReset();
		saveMessage.mockReset();
		saveEvent.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (work) => work());
		ticket.status = SupportTicketStatus.IN_PROGRESS;
	});

	it('reopens a resolved ticket when its requester replies', async () => {
		ticket.status = SupportTicketStatus.RESOLVED;
		findForUpdate.mockResolvedValue(ticket);

		await command.execute({
			authorId: requester.id,
			body: 'I still need help.',
			isAdmin: false,
			ticketId: ticket.id,
		});

		expect(ticket.status).toBe(SupportTicketStatus.OPEN);
		expect(createEvent).toHaveBeenCalledWith(expect.objectContaining({
			eventType: SupportTicketEventType.STATUS_CHANGED,
			newValue: SupportTicketStatus.OPEN,
			previousValue: SupportTicketStatus.RESOLVED,
		}));
		expect(createMessage).toHaveBeenCalledWith(expect.objectContaining({
			body: 'I still need help.',
			visibility: SupportMessageVisibility.PUBLIC,
		}));
		expect(saveTicket).toHaveBeenCalledWith(ticket);
		expect(saveEvent).toHaveBeenCalledTimes(1);
		expect(saveMessage).toHaveBeenCalledTimes(1);
	});

	it('does not allow requesters to add private notes', async () => {
		await expect(command.execute({
			authorId: requester.id,
			body: 'Internal note',
			isAdmin: false,
			ticketId: ticket.id,
			visibility: SupportMessageVisibility.PRIVATE_NOTE,
		})).rejects.toThrow(ForbiddenException);
		expect(transactional).not.toHaveBeenCalled();
	});

	it('allows Admins to add private notes without changing ticket status', async () => {
		findForUpdate.mockResolvedValueOnce(ticket);
		findUser.mockResolvedValueOnce(admin);

		await command.execute({
			authorId: admin.id,
			body: 'Check the account history.',
			isAdmin: true,
			ticketId: ticket.id,
			visibility: SupportMessageVisibility.PRIVATE_NOTE,
		});

		expect(ticket.status).toBe(SupportTicketStatus.IN_PROGRESS);
		expect(createMessage).toHaveBeenCalledWith(expect.objectContaining({
			body: 'Check the account history.',
			visibility: SupportMessageVisibility.PRIVATE_NOTE,
		}));
		expect(saveMessage).toHaveBeenCalledTimes(1);
	});

	it('hides another requester\'s ticket as not found', async () => {
		findForUpdate.mockResolvedValue({ ...ticket, requester: { id: 'different-requester' } });

		await expect(command.execute({
			authorId: requester.id,
			body: 'I need help.',
			isAdmin: false,
			ticketId: ticket.id,
		})).rejects.toThrow(NotFoundException);
		expect(createMessage).not.toHaveBeenCalled();
	});
});