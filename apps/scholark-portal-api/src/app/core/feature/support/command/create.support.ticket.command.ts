import { EntityManager } from '@mikro-orm/postgresql';
import {
	Injectable,
	NotFoundException,
	UnprocessableEntityException
} from '@nestjs/common';

import { Course } from '../../education/model/course.entity';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { Institution } from '../../education/model/institution.entity';
import { GameVersion } from '../../game/model/game.version.entity';
import { User } from '../../user/model/user.entity';
import { SupportMessage, SupportMessageVisibility } from '../model/support.message.entity';
import {
	SupportTicket,
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../model/support.ticket.entity';
import { SupportTicketEvent, SupportTicketEventType } from '../model/support.ticket.event.entity';

export interface CreateSupportTicketCommandData {
	requesterId: string;
	category: SupportTicketCategory;
	subject?: string;
	message: string;
	institutionId?: string;
	courseId?: string;
	gameVersionId?: string;
	requestedInstitutionName?: string;
	requestedCourseName?: string;
	instructorName?: string;
	requestedClassroomName?: string;
	requestedGameTitle?: string;
}

@Injectable()
export class CreateSupportTicketCommand {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(data: CreateSupportTicketCommandData): Promise<string> {
		const messageBody = this.requireText(data.message, 'Message');

		return this.entityManager.transactional(async (transactionalEntityManager) => {
			const requester = await transactionalEntityManager.findOne(User, { id: data.requesterId });
			if (!requester) {
				throw new NotFoundException('Requester not found.');
			}

			let subject = data.subject?.trim();
			let institution: Institution | undefined;
			let course: Course | undefined;
			let gameVersion: GameVersion | undefined;
			let institutionNameSnapshot: string | undefined;
			let courseNameSnapshot: string | undefined;
			let gameTitleSnapshot: string | undefined;
			let gameVersionSnapshot: string | undefined;
			let requestedInstitutionName: string | undefined;
			let requestedCourseName: string | undefined;
			let instructorName: string | undefined;
			let requestedClassroomName: string | undefined;
			let requestedGameTitle: string | undefined;

			switch (data.category) {
				case SupportTicketCategory.GENERAL:
				case SupportTicketCategory.GAME_TECHNICAL_SUPPORT: {
					subject = this.requireText(subject, 'Subject');
					if (data.category === SupportTicketCategory.GAME_TECHNICAL_SUPPORT && data.gameVersionId) {
						gameVersion = await transactionalEntityManager.findOne(
							GameVersion,
							{ id: data.gameVersionId },
							{ populate: ['game'] },
						) ?? undefined;
						if (!gameVersion?.isPublished()) {
							throw new NotFoundException('Game version not found.');
						}
						gameTitleSnapshot = gameVersion.game.title;
						gameVersionSnapshot = gameVersion.publisherVersion;
					}
					break;
				}
				case SupportTicketCategory.UNLISTED_INSTITUTION: {
					requestedInstitutionName = this.requireText(data.requestedInstitutionName, 'Institution name');
					requestedCourseName = this.requireText(data.requestedCourseName, 'Course name');
					instructorName = this.requireText(data.instructorName, 'Instructor name');
					subject = `Unlisted institution: ${requestedInstitutionName}`;
					break;
				}
				case SupportTicketCategory.UNLISTED_CLASSROOM: {
					requestedClassroomName = this.requireText(data.requestedClassroomName, 'Classroom name');
					({ institution, course } = await this.loadCatalogContext(
						transactionalEntityManager,
						data.institutionId,
						data.courseId,
					));
					institutionNameSnapshot = institution.name;
					courseNameSnapshot = course.name;
					subject = `Unlisted classroom: ${requestedClassroomName}`;
					break;
				}
				case SupportTicketCategory.UNLISTED_GAME: {
					requestedGameTitle = this.requireText(data.requestedGameTitle, 'Game title');
					({ institution, course } = await this.loadCatalogContext(
						transactionalEntityManager,
						data.institutionId,
						data.courseId,
					));
					institutionNameSnapshot = institution.name;
					courseNameSnapshot = course.name;
					subject = `Unlisted game: ${requestedGameTitle}`;
					break;
				}
			}

			const now = new Date();
			const ticket = transactionalEntityManager.create(SupportTicket, {
				category: data.category,
				course,
				courseNameSnapshot,
				gameTitleSnapshot,
				gameVersion,
				gameVersionSnapshot,
				institution,
				institutionNameSnapshot,
				instructorName,
				lastActivityAt: now,
				requestedClassroomName,
				requestedCourseName,
				requestedGameTitle,
				requestedInstitutionName,
				requester,
				status: SupportTicketStatus.OPEN,
				subject: this.requireText(subject, 'Subject'),
				urgency: SupportTicketUrgency.NORMAL,
			});
			const firstMessage = transactionalEntityManager.create(SupportMessage, {
				author: requester,
				body: messageBody,
				ticket,
				visibility: SupportMessageVisibility.PUBLIC,
			});
			const createdEvent = transactionalEntityManager.create(SupportTicketEvent, {
				actor: requester,
				eventType: SupportTicketEventType.CREATED,
				newValue: SupportTicketStatus.OPEN,
				ticket,
			});

			transactionalEntityManager.persist(ticket);
			transactionalEntityManager.persist(firstMessage);
			transactionalEntityManager.persist(createdEvent);
			await transactionalEntityManager.flush();

			return ticket.id!;
		});
	}

	private async loadCatalogContext(
		entityManager: EntityManager,
		institutionId?: string,
		courseId?: string,
	): Promise<{ institution: Institution; course: Course }> {
		const normalizedInstitutionId = this.requireText(institutionId, 'Institution');
		const normalizedCourseId = this.requireText(courseId, 'Course');
		const institution = await entityManager.findOne(Institution, {
			id: normalizedInstitutionId,
			status: EducationCatalogStatus.ACTIVE,
		});
		if (!institution) {
			throw new NotFoundException('Institution not found.');
		}

		const course = await entityManager.findOne(Course, {
			id: normalizedCourseId,
			institution: institution.id,
			status: EducationCatalogStatus.ACTIVE,
		});
		if (!course) {
			throw new NotFoundException('Course not found for the selected institution.');
		}

		return { course, institution };
	}

	private requireText(value: string | undefined, fieldName: string): string {
		const normalizedValue = value?.trim();
		if (!normalizedValue) {
			throw new UnprocessableEntityException(`${fieldName} is required.`);
		}
		return normalizedValue;
	}

}