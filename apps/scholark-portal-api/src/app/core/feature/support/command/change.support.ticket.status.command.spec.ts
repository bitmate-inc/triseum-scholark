import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportTicket, SupportTicketStatus } from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { ChangeSupportTicketStatusCommand } from './change.support.ticket.status.command';

describe(ChangeSupportTicketStatusCommand.name, () => {
	const ticket = { id: 'ticket-id', status: SupportTicketStatus.OPEN } as SupportTicket;
	const actor = { id: 'admin-id' };
	const findForUpdate = jest.fn();
	const findUser = jest.fn();
	const createEvent = jest.fn((data) => ({ ...data }));
	const saveTicket = jest.fn();
	const saveEvent = jest.fn();
	const transactional = jest.fn(async (work: () => Promise<unknown>) => work());
	const unitOfWork = { transactional } as unknown as MikroOrmUnitOfWork;
	const command = new ChangeSupportTicketStatusCommand(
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
		ticket.status = SupportTicketStatus.OPEN;
	});

	it('updates status and records an audit event', async () => {
		findForUpdate.mockResolvedValueOnce(ticket);
		findUser.mockResolvedValueOnce(actor);

		await command.execute(ticket.id!, actor.id, SupportTicketStatus.RESOLVED);

		expect(ticket.status).toBe(SupportTicketStatus.RESOLVED);
		expect(createEvent).toHaveBeenCalledWith(expect.objectContaining({
			actor,
			eventType: SupportTicketEventType.STATUS_CHANGED,
			newValue: SupportTicketStatus.RESOLVED,
			previousValue: SupportTicketStatus.OPEN,
			ticket,
		}));
		expect(saveTicket).toHaveBeenCalledWith(ticket);
		expect(saveEvent).toHaveBeenCalledTimes(1);
	});
});