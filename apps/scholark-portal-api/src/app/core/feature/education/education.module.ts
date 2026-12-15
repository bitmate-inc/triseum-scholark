import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Global, Module } from '@nestjs/common';

import { AcquireSectionGameListingCommand } from '../game/command/acquire.section.game.listing.command';
import { RedeemAcquisitionCodeCommand } from '../game/command/redeem.acquisition.code.command';
import { GameModule } from '../game/game.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { AcceptInstructorInvitationCommand } from './command/accept.instructor.invitation.command';
import { CalculateGameLicenseGradeCommand } from './command/calculate.game.license.grade.command';
import { CreateInstructorInvitationCommand } from './command/create.instructor.invitation.command';
import { CreateSectionGameGradingRuleCommand } from './command/create.section.game.grading.rule.command';
import { CreateSectionInviteCommand } from './command/create.section.invite.command';
import { EmailSectionAcquisitionLinkCommand } from './command/email.section.acquisition.link.command';
import { FreezeDueSectionGradesCommand } from './command/freeze.due.section.grades.command';
import { AcquisitionCode } from './model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from './model/acquisition.code.redemption.entity';
import { Course } from './model/course.entity';
import { GameGradeResult } from './model/game.grade.result.entity';
import { Institution } from './model/institution.entity';
import { Instructor } from './model/instructor.entity';
import { InstructorInvitation } from './model/instructor.invitation.entity';
import { InstructorUser } from './model/instructor.user.entity';
import { Section } from './model/section.entity';
import { SectionGameGradingRule } from './model/section.game.grading.rule.entity';
import { SectionGameListing } from './model/section.game.listing.entity';
import { GetInstructorInvitationQuery } from './query/get.instructor.invitation.query';
import {
	GetInstructorProfileQuery,
	GetInstructorSectionListQuery,
	GetInstructorSectionQuery,
} from './query/get.instructor.portal.query';
import { AcquisitionCodeRepository } from './repository/acquisition.code.repository';
import { CourseRepository } from './repository/course.repository';
import { GameGradeResultRepository } from './repository/game.grade.result.repository';
import { InstitutionRepository } from './repository/institution.repository';
import { InstructorInvitationRepository } from './repository/instructor.invitation.repository';
import { InstructorRepository } from './repository/instructor.repository';
import { InstructorUserRepository } from './repository/instructor.user.repository';
import { SectionGameGradingRuleRepository } from './repository/section.game.grading.rule.repository';
import { SectionGameListingRepository } from './repository/section.game.listing.repository';
import { SectionRepository } from './repository/section.repository';
import { AcquisitionCodeIssuer } from './service/acquisition.code.issuer';

@Global()
@Module({
	exports: [
		InstructorInvitationRepository,
		SectionGameGradingRuleRepository,
		GameGradeResultRepository,
		AcquireSectionGameListingCommand,
		RedeemAcquisitionCodeCommand,
		CreateSectionGameGradingRuleCommand,
		CreateSectionInviteCommand,
		EmailSectionAcquisitionLinkCommand,
		AcquisitionCodeIssuer,
		CalculateGameLicenseGradeCommand,
		FreezeDueSectionGradesCommand,
		SectionGameListingRepository,
		AcquisitionCodeRepository,
		SectionRepository,
		CourseRepository,
		InstitutionRepository,
		InstructorRepository,
		InstructorUserRepository,
		GetInstructorSectionListQuery,
		GetInstructorSectionQuery,
		GetInstructorProfileQuery,
		GetInstructorInvitationQuery,
		CreateInstructorInvitationCommand,
		AcceptInstructorInvitationCommand,
		MikroOrmModule,
	],
	imports: [
		MikroOrmModule.forFeature([
			Institution,
			Course,
			Section,
			SectionGameGradingRule,
			SectionGameListing,
			GameGradeResult,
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
		SectionGameGradingRuleRepository,
		GameGradeResultRepository,
		AcquireSectionGameListingCommand,
		RedeemAcquisitionCodeCommand,
		CreateSectionGameGradingRuleCommand,
		CreateSectionInviteCommand,
		EmailSectionAcquisitionLinkCommand,
		AcquisitionCodeIssuer,
		CalculateGameLicenseGradeCommand,
		FreezeDueSectionGradesCommand,
		SectionGameListingRepository,
		AcquisitionCodeRepository,
		SectionRepository,
		CourseRepository,
		InstitutionRepository,
		InstructorRepository,
		InstructorUserRepository,
		GetInstructorSectionListQuery,
		GetInstructorSectionQuery,
		GetInstructorProfileQuery,
		GetInstructorInvitationQuery,
		CreateInstructorInvitationCommand,
		AcceptInstructorInvitationCommand,
	],
})
export class EducationModule {}