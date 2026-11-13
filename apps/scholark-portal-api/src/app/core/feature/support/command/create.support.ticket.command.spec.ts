import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { CourseRepository } from '../../education/repository/course.repository';
import { InstitutionRepository } from '../../education/repository/institution.repository';
import { GameVersionRepository } from '../../game/repository/game.version.repository';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { SupportMessageVisibility } from '../model/support.message.entity';
import {
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { SupportMessageRepository } from '../repository/support.message.repository';
import { SupportTicketEventRepository } from '../repository/support.ticket.event.repository';
import { SupportTicketRepository } from '../repository/support.ticket.repository';
import { CreateSupportTicketCommand } from './create.support.ticket.command';

describe(CreateSupportTicketCommand.name, () => {
	const requester = { id: 'requester-id' };
	const institution = { id: 'institution-id', name: 'North College', status: EducationCatalogStatus.ACTIVE };
	const course = { id: 'course-id', institution: institution.id, name: 'History', status: EducationCatalogStatus.ACTIVE };
	const findRequester = jest.fn();
	const findInstitution = jest.fn();
	const findCourse = jest.fn();
	const findGameVersion = jest.fn();
	const createTicket = jest.fn((data) => ({ id: 'ticket-id', ...data }));
	const createMessage = jest.fn((data) => ({ ...data }));
	const createEvent = jest.fn((data) => ({ ...data }));
	const saveTicket = jest.fn();
	const saveMessage = jest.fn();
	const saveEvent = jest.fn();
	const work = jest.fn(async (callback: () => Promise<unknown>) => callback());
	const unitOfWork = { transactional: work } as unknown as MikroOrmUnitOfWork;
	const command = new CreateSupportTicketCommand(
		unitOfWork,
		{ create: createTicket, save: saveTicket } as unknown as SupportTicketRepository,
		{ create: createMessage, save: saveMessage } as unknown as SupportMessageRepository,
		{ create: createEvent, save: saveEvent } as unknown as SupportTicketEventRepository,
		{ findOneBy: findRequester } as unknown as UserEntityRepository,
		{ findOneBy: findInstitution } as unknown as InstitutionRepository,
		{ findOneBy: findCourse } as unknown as CourseRepository,
		{ findOneBy: findGameVersion } as unknown as GameVersionRepository,
	);

	beforeEach(() => {
		findRequester.mockReset();
		findInstitution.mockReset();
		findCourse.mockReset();
		findGameVersion.mockReset();
		createTicket.mockClear();
		createMessage.mockClear();
		createEvent.mockClear();
		saveTicket.mockReset();
		saveMessage.mockReset();
		saveEvent.mockReset();
		work.mockReset();
		work.mockImplementation(async (callback) => callback());
	});

	it('creates an unlisted-classroom ticket with validated and snapshotted context', async () => {
		findRequester.mockResolvedValueOnce(requester);
		findInstitution.mockResolvedValueOnce(institution);
		findCourse.mockResolvedValueOnce(course);

		await expect(command.execute({
			category: SupportTicketCategory.UNLISTED_CLASSROOM,
			courseId: course.id,
			institutionId: institution.id,
			message: 'Please add my classroom.',
			requestedClassroomName: 'Class 4A',
			requesterId: requester.id,
		})).resolves.toBe('ticket-id');

		const ticketData = createTicket.mock.calls[0][0];
		expect(ticketData).toMatchObject({
			category: SupportTicketCategory.UNLISTED_CLASSROOM,
			course,
			courseNameSnapshot: 'History',
			institution,
			institutionNameSnapshot: 'North College',
			requestedClassroomName: 'Class 4A',
			status: SupportTicketStatus.OPEN,
			subject: 'Unlisted classroom: Class 4A',
			urgency: SupportTicketUrgency.NORMAL,
		});
		expect(saveTicket).toHaveBeenCalledTimes(1);
		expect(saveMessage).toHaveBeenCalledWith(expect.objectContaining({
			body: 'Please add my classroom.',
			visibility: SupportMessageVisibility.PUBLIC,
		}));
		expect(saveEvent).toHaveBeenCalledWith(expect.objectContaining({
			eventType: SupportTicketEventType.CREATED,
			newValue: SupportTicketStatus.OPEN,
		}));
	});

	it('rejects a course that does not belong to the selected institution', async () => {
		findRequester.mockResolvedValueOnce(requester);
		findInstitution.mockResolvedValueOnce(institution);
		findCourse.mockResolvedValueOnce(null);

		await expect(command.execute({
			category: SupportTicketCategory.UNLISTED_CLASSROOM,
			courseId: 'other-course-id',
			institutionId: institution.id,
			message: 'Please add my classroom.',
			requestedClassroomName: 'Class 4A',
			requesterId: requester.id,
		})).rejects.toThrow(NotFoundException);
		expect(saveTicket).not.toHaveBeenCalled();
	});

	it('requires a subject for general support', async () => {
		findRequester.mockResolvedValueOnce(requester);

		await expect(command.execute({
			category: SupportTicketCategory.GENERAL,
			message: 'I need help.',
			requesterId: requester.id,
		})).rejects.toThrow(UnprocessableEntityException);
		expect(saveTicket).not.toHaveBeenCalled();
	});
});