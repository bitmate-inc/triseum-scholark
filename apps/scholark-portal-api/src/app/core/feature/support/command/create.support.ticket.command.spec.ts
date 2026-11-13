import { EntityManager } from '@mikro-orm/postgresql';
import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';

import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { SupportMessageVisibility } from '../model/support.message.entity';
import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../model/support.ticket.entity';
import { SupportTicketEventType } from '../model/support.ticket.event.entity';
import { CreateSupportTicketCommand } from './create.support.ticket.command';

describe(CreateSupportTicketCommand.name, () => {
	const requester = { id: 'requester-id' };
	const institution = { id: 'institution-id', name: 'North College', status: EducationCatalogStatus.ACTIVE };
	const course = { id: 'course-id', institution: institution.id, name: 'History', status: EducationCatalogStatus.ACTIVE };
	const findOne = jest.fn();
	const create = jest.fn((entity, data) => entity === SupportTicket ? { id: 'ticket-id', ...data } : { ...data });
	const persist = jest.fn();
	const flush = jest.fn();
	const transactionalEntityManager = { create, findOne, flush, persist };
	const transactional = jest.fn(async (callback: (entityManager: unknown) => unknown) => callback(transactionalEntityManager));
	const entityManager = { transactional } as unknown as EntityManager;
	const command = new CreateSupportTicketCommand(entityManager);

	beforeEach(() => {
		create.mockClear();
		findOne.mockReset();
		flush.mockReset();
		persist.mockReset();
		transactional.mockReset();
		transactional.mockImplementation(async (callback) => callback(transactionalEntityManager));
	});

	it('creates an unlisted-classroom ticket with validated and snapshotted context', async () => {
		findOne
			.mockResolvedValueOnce(requester)
			.mockResolvedValueOnce(institution)
			.mockResolvedValueOnce(course);

		await expect(command.execute({
			category: SupportTicketCategory.UNLISTED_CLASSROOM,
			courseId: course.id,
			institutionId: institution.id,
			message: 'Please add my classroom.',
			requestedClassroomName: 'Class 4A',
			requesterId: requester.id,
		})).resolves.toBe('ticket-id');

		const ticketData = create.mock.calls.find(([entity]) => entity === SupportTicket)![1];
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
		expect(persist).toHaveBeenCalledTimes(3);
		expect(persist.mock.calls[1][0]).toMatchObject({
			body: 'Please add my classroom.',
			visibility: SupportMessageVisibility.PUBLIC,
		});
		expect(persist.mock.calls[2][0]).toMatchObject({
			eventType: SupportTicketEventType.CREATED,
			newValue: SupportTicketStatus.OPEN,
		});
	});

	it('rejects a course that does not belong to the selected institution', async () => {
		findOne
			.mockResolvedValueOnce(requester)
			.mockResolvedValueOnce(institution)
			.mockResolvedValueOnce(null);

		await expect(command.execute({
			category: SupportTicketCategory.UNLISTED_CLASSROOM,
			courseId: 'other-course-id',
			institutionId: institution.id,
			message: 'Please add my classroom.',
			requestedClassroomName: 'Class 4A',
			requesterId: requester.id,
		})).rejects.toThrow(NotFoundException);
		expect(persist).not.toHaveBeenCalled();
	});

	it('requires a subject for general support', async () => {
		findOne.mockResolvedValueOnce(requester);

		await expect(command.execute({
			category: SupportTicketCategory.GENERAL,
			message: 'I need help.',
			requesterId: requester.id,
		})).rejects.toThrow(UnprocessableEntityException);
	});
});