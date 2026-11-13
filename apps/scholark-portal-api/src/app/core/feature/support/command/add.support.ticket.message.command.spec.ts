import { EntityManager } from '@mikro-orm/postgresql';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { SupportMessage, SupportMessageVisibility } from '../model/support.message.entity';
import { SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';
import { AddSupportTicketMessageCommand } from './add.support.ticket.message.command';

describe(AddSupportTicketMessageCommand.name, () => {
	const requester = { id: 'requester-id' };
	const admin = { id: 'admin-id' };
	const ticket = { id: 'ticket-id', requester, status: SupportTicketStatus.IN_PROGRESS };
	const findOne = jest.fn();
	const create = jest.fn((_entity, data) => ({ ...data }));
	const persist = jest.fn();
	const flush = jest.fn();
	const transactionalEntityManager = { create, findOne, flush, persist };
	const transactional = jest.fn(async (callback: (entityManager: unknown) => unknown) => callback(transactionalEntityManager));
	const entityManager = { transactional } as unknown as EntityManager;
	const command = new AddSupportTicketMessageCommand(entityManager);

	beforeEach(() => {
		create.mockClear();
		findOne.mockReset();
		flush.mockReset();
		persist.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (callback) => callback(transactionalEntityManager));
		ticket.status = SupportTicketStatus.IN_PROGRESS;
	});

	it('reopens a resolved ticket when its requester replies', async () => {
		ticket.status = SupportTicketStatus.RESOLVED;
		findOne.mockResolvedValue(ticket);

		await command.execute({
			authorId: requester.id,
			body: 'I still need help.',
			isAdmin: false,
			ticketId: ticket.id,
		});

		expect(ticket.status).toBe(SupportTicketStatus.OPEN);
		expect(create).toHaveBeenCalledWith(SupportTicketEvent, expect.objectContaining({
			eventType: SupportTicketEventType.STATUS_CHANGED,
			newValue: SupportTicketStatus.OPEN,
			previousValue: SupportTicketStatus.RESOLVED,
		}));
		expect(create).toHaveBeenCalledWith(SupportMessage, expect.objectContaining({
			body: 'I still need help.',
			visibility: SupportMessageVisibility.PUBLIC,
		}));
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
		findOne
			.mockResolvedValueOnce(ticket)
			.mockResolvedValueOnce(admin);

		await command.execute({
			authorId: admin.id,
			body: 'Check the account history.',
			isAdmin: true,
			ticketId: ticket.id,
			visibility: SupportMessageVisibility.PRIVATE_NOTE,
		});

		expect(ticket.status).toBe(SupportTicketStatus.IN_PROGRESS);
		expect(create).toHaveBeenCalledWith(SupportMessage, expect.objectContaining({
			body: 'Check the account history.',
			visibility: SupportMessageVisibility.PRIVATE_NOTE,
		}));
	});

	it('hides another requester\'s ticket as not found', async () => {
		findOne.mockResolvedValue({ ...ticket, requester: { id: 'different-requester' } });

		await expect(command.execute({
			authorId: requester.id,
			body: 'I need help.',
			isAdmin: false,
			ticketId: ticket.id,
		})).rejects.toThrow(NotFoundException);
		expect(create).not.toHaveBeenCalled();
	});
});