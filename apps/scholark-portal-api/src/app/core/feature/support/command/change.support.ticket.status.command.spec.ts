import { EntityManager } from '@mikro-orm/postgresql';

import { SupportTicket, SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';
import { ChangeSupportTicketStatusCommand } from './change.support.ticket.status.command';

describe(ChangeSupportTicketStatusCommand.name, () => {
	const ticket = { id: 'ticket-id', status: SupportTicketStatus.OPEN } as SupportTicket;
	const actor = { id: 'admin-id' };
	const findOne = jest.fn();
	const create = jest.fn((_entity, data) => ({ ...data }));
	const persist = jest.fn();
	const flush = jest.fn();
	const transactionalEntityManager = { create, findOne, flush, persist };
	const transactional = jest.fn(async (callback: (entityManager: unknown) => unknown) => callback(transactionalEntityManager));
	const entityManager = { transactional } as unknown as EntityManager;
	const command = new ChangeSupportTicketStatusCommand(entityManager);

	beforeEach(() => {
		create.mockClear();
		findOne.mockReset();
		flush.mockReset();
		persist.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (callback) => callback(transactionalEntityManager));
		ticket.status = SupportTicketStatus.OPEN;
	});

	it('updates status and records an audit event', async () => {
		findOne.mockResolvedValueOnce(ticket).mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketStatus.RESOLVED);

		expect(ticket.status).toBe(SupportTicketStatus.RESOLVED);
		expect(create).toHaveBeenCalledWith(SupportTicketEvent, expect.objectContaining({
			actor,
			eventType: SupportTicketEventType.STATUS_CHANGED,
			newValue: SupportTicketStatus.RESOLVED,
			previousValue: SupportTicketStatus.OPEN,
			ticket,
		}));
		expect(persist).toHaveBeenCalledTimes(2);
	});
});