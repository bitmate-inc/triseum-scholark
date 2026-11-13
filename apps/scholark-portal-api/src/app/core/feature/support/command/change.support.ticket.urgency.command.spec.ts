import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportTicket, SupportTicketUrgency } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { ChangeSupportTicketUrgencyCommand } from './change.support.ticket.urgency.command';

describe(ChangeSupportTicketUrgencyCommand.name, () => {
	const ticket = { id: 'ticket-id', urgency: SupportTicketUrgency.NORMAL } as SupportTicket;
	const actor = { id: 'admin-id' };
	const findForUpdate = jest.fn();
	const findUser = jest.fn();
	const createEvent = jest.fn((data) => ({ ...data }));
	const saveTicket = jest.fn();
	const saveEvent = jest.fn();
	const transactional = jest.fn(async (work: () => Promise<unknown>) => work());
	const unitOfWork = { transactional } as unknown as MikroOrmUnitOfWork;
	const command = new ChangeSupportTicketUrgencyCommand(
		unitOfWork,
		{ findForUpdate, save: saveTicket } as unknown as SupportTicketRepository,
		{ create: createEvent, save: saveEvent } as unknown as SupportTicketEventRepository,
		{ findOneBy: findUser } as unknown as UserEntityRepository,
	);

	beforeEach(() => {
		findForUpdate.mockReset();
		findUser.mockReset();
		createEvent.mockClear();
		saveTicket.mockReset();
		saveEvent.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (work) => work());
		ticket.urgency = SupportTicketUrgency.NORMAL;
	});

	it('updates urgency and records the Admin actor and prior value', async () => {
		findForUpdate.mockResolvedValueOnce(ticket);
		findUser.mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketUrgency.HIGH);

		expect(ticket.urgency).toBe(SupportTicketUrgency.HIGH);
		expect(createEvent).toHaveBeenCalledWith(expect.objectContaining({
			actor,
			eventType: SupportTicketEventType.URGENCY_CHANGED,
			newValue: SupportTicketUrgency.HIGH,
			previousValue: SupportTicketUrgency.NORMAL,
			ticket,
		}));
		expect(saveTicket).toHaveBeenCalledWith(ticket);
		expect(saveEvent).toHaveBeenCalledTimes(1);
	});

	it('does not create an audit event when the urgency is unchanged', async () => {
		findForUpdate.mockResolvedValueOnce(ticket);
		findUser.mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketUrgency.NORMAL);

		expect(createEvent).not.toHaveBeenCalled();
		expect(saveTicket).not.toHaveBeenCalled();
		expect(saveEvent).not.toHaveBeenCalled();
	});
});