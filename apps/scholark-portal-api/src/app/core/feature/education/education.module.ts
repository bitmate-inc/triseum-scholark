import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { AcquisitionEventsModule } from '../acquisition/acquisition.events.module';
import { GameModule } from '../game/game.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { AcceptInstructorInvitationCommand } from './command/accept.instructor.invitation.command';
import { CreateInstructorInvitationCommand } from './command/create.instructor.invitation.command';
import { CreateSectionInviteCommand } from './command/create.section.invite.command';
import { EmailSectionAcquisitionLinkCommand } from './command/email.section.acquisition.link.command';
import { AcquisitionCode } from './model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from './model/acquisition.code.redemption.entity';
import { Course } from './model/course.entity';
import { Institution } from './model/institution.entity';
import { Instructor } from './model/instructor.entity';
import { InstructorInvitation } from './model/instructor.invitation.entity';
import { InstructorUser } from './model/instructor.user.entity';
import { Section } from './model/section.entity';
import { SectionGameListing } from './model/section.game.listing.entity';
import { GetInstructorAcquisitionLinksQuery } from './query/get.instructor.acquisition.links.query';
import { GetInstructorInvitationQuery } from './query/get.instructor.invitation.query';
import {
	GetInstructorProfileQuery,
	GetInstructorSectionListQuery,
	GetInstructorSectionQuery,
} from './query/get.instructor.portal.query';
import { GetInstructorProgressStatisticsQuery } from './query/get.instructor.progress.statistics.query';
import { AcquisitionCodeRepository } from './repository/acquisition.code.repository';
import { CourseRepository } from './repository/course.repository';
import { InstitutionRepository } from './repository/institution.repository';
import { InstructorInvitationRepository } from './repository/instructor.invitation.repository';
import { InstructorRepository } from './repository/instructor.repository';
import { InstructorUserRepository } from './repository/instructor.user.repository';
import { SectionGameListingRepository } from './repository/section.game.listing.repository';
import { SectionRepository } from './repository/section.repository';
import { AcquisitionCodeIssuer } from './service/acquisition.code.issuer';

@Module({
	exports: [
		InstructorInvitationRepository,
		CreateSectionInviteCommand,
		EmailSectionAcquisitionLinkCommand,
		AcquisitionCodeIssuer,
		SectionGameListingRepository,
		AcquisitionCodeRepository,
		SectionRepository,
		CourseRepository,
		InstitutionRepository,
		InstructorRepository,
		InstructorUserRepository,
		GetInstructorSectionListQuery,
		GetInstructorSectionQuery,
		GetInstructorAcquisitionLinksQuery,
		GetInstructorProgressStatisticsQuery,
		GetInstructorProfileQuery,
		GetInstructorInvitationQuery,
		CreateInstructorInvitationCommand,
		AcceptInstructorInvitationCommand,
		MikroOrmModule,
	],
	imports: [
		AcquisitionEventsModule,
		MikroOrmModule.forFeature([
			Institution,
			Course,
			Section,
			SectionGameListing,
			Instructor,
			InstructorInvitation,
			InstructorUser,
			AcquisitionCode,
			AcquisitionCodeRedemption,
		]),
		GameModule,
		TaxonomyModule,
	],
	providers: [
		InstructorInvitationRepository,
		CreateSectionInviteCommand,
		EmailSectionAcquisitionLinkCommand,
		AcquisitionCodeIssuer,
		SectionGameListingRepository,
		AcquisitionCodeRepository,
		SectionRepository,
		CourseRepository,
		InstitutionRepository,
		InstructorRepository,
		InstructorUserRepository,
		GetInstructorSectionListQuery,
		GetInstructorSectionQuery,
		GetInstructorAcquisitionLinksQuery,
		GetInstructorProgressStatisticsQuery,
		GetInstructorProfileQuery,
		GetInstructorInvitationQuery,
		CreateInstructorInvitationCommand,
		AcceptInstructorInvitationCommand,
	],
})
export class EducationModule {}