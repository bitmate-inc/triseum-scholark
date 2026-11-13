import { EntityManager } from '@mikro-orm/postgresql';

import { SupportTicket, SupportTicketUrgency } from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';
import { ChangeSupportTicketUrgencyCommand } from './change.support.ticket.urgency.command';

describe(ChangeSupportTicketUrgencyCommand.name, () => {
	const ticket = { id: 'ticket-id', urgency: SupportTicketUrgency.NORMAL } as SupportTicket;
	const actor = { id: 'admin-id' };
	const findOne = jest.fn();
	const create = jest.fn((_entity, data) => ({ ...data }));
	const persist = jest.fn();
	const flush = jest.fn();
	const transactionalEntityManager = { create, findOne, flush, persist };
	const transactional = jest.fn(async (callback: (entityManager: unknown) => unknown) => callback(transactionalEntityManager));
	const entityManager = { transactional } as unknown as EntityManager;
	const command = new ChangeSupportTicketUrgencyCommand(entityManager);

	beforeEach(() => {
		create.mockClear();
		findOne.mockReset();
		flush.mockReset();
		persist.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (callback) => callback(transactionalEntityManager));
		ticket.urgency = SupportTicketUrgency.NORMAL;
	});

	it('updates urgency and records the Admin actor and prior value', async () => {
		findOne.mockResolvedValueOnce(ticket).mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketUrgency.HIGH);

		expect(ticket.urgency).toBe(SupportTicketUrgency.HIGH);
		expect(create).toHaveBeenCalledWith(SupportTicketEvent, expect.objectContaining({
			actor,
			eventType: SupportTicketEventType.URGENCY_CHANGED,
			newValue: SupportTicketUrgency.HIGH,
			previousValue: SupportTicketUrgency.NORMAL,
			ticket,
		}));
		expect(persist).toHaveBeenCalledTimes(2);
	});

	it('does not create an audit event when the urgency is unchanged', async () => {
		findOne.mockResolvedValueOnce(ticket).mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketUrgency.NORMAL);

		expect(create).not.toHaveBeenCalled();
		expect(persist).not.toHaveBeenCalled();
	});
});