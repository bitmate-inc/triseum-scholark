import {
	Injectable,
	NotFoundException,
	UnprocessableEntityException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { Course } from '../../education/model/course.entity';
import { EducationCatalogStatus } from '../../education/model/education.catalog.status';
import { Institution } from '../../education/model/institution.entity';
import { CourseRepository } from '../../education/repository/course.repository';
import { InstitutionRepository } from '../../education/repository/institution.repository';
import { GameVersion } from '../../game/model/game.version.entity';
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

	constructor(
		private readonly unitOfWork: MikroOrmUnitOfWork,
		private readonly supportTicketRepository: SupportTicketRepository,
		private readonly supportMessageRepository: SupportMessageRepository,
		private readonly supportTicketEventRepository: SupportTicketEventRepository,
		private readonly userRepository: UserEntityRepository,
		private readonly institutionRepository: InstitutionRepository,
		private readonly courseRepository: CourseRepository,
		private readonly gameVersionRepository: GameVersionRepository,
	) {}

	async execute(data: CreateSupportTicketCommandData): Promise<string> {
		const messageBody = this.requireText(data.message, 'Message');

		return this.unitOfWork.transactional(async () => {
			const requester = await this.userRepository.findOneBy({ id: data.requesterId });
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
						gameVersion = await this.gameVersionRepository.findOneBy(
							{ id: data.gameVersionId },
							{ relations: { game: true } },
						);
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
					({ institution, course } = await this.loadCatalogContext(data.institutionId, data.courseId));
					institutionNameSnapshot = institution.name;
					courseNameSnapshot = course.name;
					subject = `Unlisted classroom: ${requestedClassroomName}`;
					break;
				}
				case SupportTicketCategory.UNLISTED_GAME: {
					requestedGameTitle = this.requireText(data.requestedGameTitle, 'Game title');
					({ institution, course } = await this.loadCatalogContext(data.institutionId, data.courseId));
					institutionNameSnapshot = institution.name;
					courseNameSnapshot = course.name;
					subject = `Unlisted game: ${requestedGameTitle}`;
					break;
				}
			}

			const now = new Date();
			const ticket = this.supportTicketRepository.create({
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
			const firstMessage = this.supportMessageRepository.create({
				author: requester,
				body: messageBody,
				ticket,
				visibility: SupportMessageVisibility.PUBLIC,
			});
			const createdEvent = this.supportTicketEventRepository.create({
				actor: requester,
				eventType: SupportTicketEventType.CREATED,
				newValue: SupportTicketStatus.OPEN,
				ticket,
			});

			await this.supportTicketRepository.save(ticket);
			await this.supportMessageRepository.save(firstMessage);
			await this.supportTicketEventRepository.save(createdEvent);

			return ticket.id!;
		});
	}

	private async loadCatalogContext(
		institutionId?: string,
		courseId?: string,
	): Promise<{ institution: Institution; course: Course }> {
		const normalizedInstitutionId = this.requireText(institutionId, 'Institution');
		const normalizedCourseId = this.requireText(courseId, 'Course');
		const institution = await this.institutionRepository.findOneBy({
			id: normalizedInstitutionId,
			status: EducationCatalogStatus.ACTIVE,
		});
		if (!institution) {
			throw new NotFoundException('Institution not found.');
		}

		const course = await this.courseRepository.findOneBy({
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