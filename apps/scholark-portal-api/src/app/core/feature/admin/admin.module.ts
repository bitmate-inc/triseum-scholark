import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { AcquisitionEventsModule } from '../acquisition/acquisition.events.module';
import { GameAcquisition } from '../acquisition/model/game.acquisition.entity';
import { GamePaymentAttempt } from '../acquisition/model/game.payment.attempt.entity';
import { EducationModule } from '../education/education.module';
import { AcquisitionCode } from '../education/model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../education/model/acquisition.code.redemption.entity';
import { Course } from '../education/model/course.entity';
import { Institution } from '../education/model/institution.entity';
import { Instructor } from '../education/model/instructor.entity';
import { Section } from '../education/model/section.entity';
import { SectionGameListing } from '../education/model/section.game.listing.entity';
import { GameModule } from '../game/game.module';
import { Game } from '../game/model/game.entity';
import { GameLicense } from '../game/model/game.license.entity';
import { GameVersion } from '../game/model/game.version.entity';
import { PublicGameListing } from '../game/model/public.game.listing.entity';
import { PublicGameListingPriceGroup } from '../game/model/public.game.listing.price.group.entity';
import { PublicGameListingPriceGroupLanguage } from '../game/model/public.game.listing.price.group.language.entity';
import { Publisher } from '../publisher/model/publisher.entity';
import { PublisherFeatureModule } from '../publisher/publisher.module';
import { TaxonomyTerm } from '../taxonomy/model/taxonomy.term.entity';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { User } from '../user/model/user.entity';
import { CreateAdminAcquisitionCodesCommand } from './command/create.admin.acquisition.codes.command';
import { CreateAdminCourseCommand } from './command/create.admin.course.command';
import { CreateAdminGameCommand } from './command/create.admin.game.command';
import { CreateAdminGameListingCommand } from './command/create.admin.game.listing.command';
import { CreateAdminGameVersionCommand } from './command/create.admin.game.version.command';
import { CreateAdminInstitutionCommand } from './command/create.admin.institution.command';
import { CreateAdminInstructorCommand } from './command/create.admin.instructor.command';
import { CreateAdminPublisherCommand } from './command/create.admin.publisher.command';
import { CreateAdminSectionCommand } from './command/create.admin.section.command';
import { CreateAdminSectionGameListingCommand } from './command/create.admin.section.game.listing.command';
import { CreateAdminTaxonomyTermCommand } from './command/create.admin.taxonomy.term.command';
import { ExtendAdminSectionGameLicensesCommand } from './command/extend.admin.section.game.licenses.command';
import { LinkAdminInstructorAccountCommand } from './command/link.admin.instructor.account.command';
import { LinkAdminPublisherMemberCommand } from './command/link.admin.publisher.member.command';
import { RevokeAdminAcquisitionCodeCommand } from './command/revoke.admin.acquisition.code.command';
import { UpdateAdminCourseCommand } from './command/update.admin.course.command';
import { UpdateAdminGameCommand } from './command/update.admin.game.command';
import { UpdateAdminGameVersionCommand } from './command/update.admin.game.version.command';
import { UpdateAdminInstitutionCommand } from './command/update.admin.institution.command';
import { UpdateAdminInstructorCommand } from './command/update.admin.instructor.command';
import { UpdateAdminPublicGameListingCommand } from './command/update.admin.public.game.listing.command';
import { UpdateAdminPublisherCommand } from './command/update.admin.publisher.command';
import { UpdateAdminSectionCommand } from './command/update.admin.section.command';
import { UpdateAdminSectionGameListingCommand } from './command/update.admin.section.game.listing.command';
import { UpdateAdminTaxonomyTermCommand } from './command/update.admin.taxonomy.term.command';
import { AdminUser } from './model/admin.user.entity';
import { GetAdminAcquisitionCodeListQuery } from './query/get.admin.acquisition.code.list.query';
import { GetAdminAcquisitionReportQuery } from './query/get.admin.acquisition.report.query';
import {
	GetAdminAcquisitionListQuery,
	GetAdminLicenseListQuery,
	GetAdminPaymentAttemptListQuery
} from './query/get.admin.billing.query';
import { GetAdminGameListingListQuery } from './query/get.admin.game.listing.query';
import { GetAdminGameListQuery, GetAdminGameQuery } from './query/get.admin.game.query';
import { GetAdminGameVersionOptionsQuery } from './query/get.admin.game.version.options.query';
import { GetAdminInstructorListQuery, GetAdminInstructorQuery } from './query/get.admin.instructor.query';
import { GetAdminPublisherListQuery, GetAdminPublisherQuery } from './query/get.admin.publisher.query';
import { GetAdminSectionGameListingListQuery, GetAdminSectionGameListingQuery } from './query/get.admin.section.game.listing.query';
import { GetAdminSectionListQuery } from './query/get.admin.section.list.query';
import { GetAdminTaxonomyTermListQuery } from './query/get.admin.taxonomy.term.query';
import { GetAdminUserListQuery } from './query/get.admin.user.list.query';
import { AdminUserRepository } from './repository/admin.user.repository';

@Module({
	exports: [ExtendAdminSectionGameLicensesCommand, AdminUserRepository, CreateAdminAcquisitionCodesCommand, RevokeAdminAcquisitionCodeCommand, CreateAdminSectionCommand, CreateAdminSectionGameListingCommand, CreateAdminCourseCommand, CreateAdminGameCommand, CreateAdminGameListingCommand, CreateAdminGameVersionCommand, CreateAdminInstitutionCommand, CreateAdminInstructorCommand, LinkAdminInstructorAccountCommand, LinkAdminPublisherMemberCommand, CreateAdminPublisherCommand, CreateAdminTaxonomyTermCommand, GetAdminAcquisitionCodeListQuery, GetAdminAcquisitionListQuery, GetAdminAcquisitionReportQuery, GetAdminSectionGameListingListQuery, GetAdminSectionGameListingQuery, GetAdminSectionListQuery, GetAdminGameListQuery, GetAdminGameVersionOptionsQuery, GetAdminGameListingListQuery, GetAdminGameQuery, GetAdminInstructorListQuery, GetAdminInstructorQuery, GetAdminLicenseListQuery, GetAdminPaymentAttemptListQuery, GetAdminPublisherListQuery, GetAdminPublisherQuery, GetAdminTaxonomyTermListQuery, GetAdminUserListQuery, MikroOrmModule, UpdateAdminSectionCommand, UpdateAdminSectionGameListingCommand, UpdateAdminCourseCommand, UpdateAdminGameCommand, UpdateAdminGameVersionCommand, UpdateAdminInstitutionCommand, UpdateAdminInstructorCommand, UpdateAdminPublisherCommand, UpdateAdminPublicGameListingCommand, UpdateAdminTaxonomyTermCommand],
	imports: [AcquisitionEventsModule, EducationModule, GameModule, PublisherFeatureModule, MikroOrmModule.forFeature([AcquisitionCode, AcquisitionCodeRedemption, AdminUser, Section, SectionGameListing, Course, Game, GameAcquisition, GameLicense, GamePaymentAttempt, GameVersion, Institution, Instructor, PublicGameListing, PublicGameListingPriceGroup, PublicGameListingPriceGroupLanguage, Publisher, TaxonomyTerm, User]), TaxonomyModule],
	providers: [ExtendAdminSectionGameLicensesCommand, AdminUserRepository, CreateAdminAcquisitionCodesCommand, RevokeAdminAcquisitionCodeCommand, CreateAdminSectionCommand, CreateAdminSectionGameListingCommand, CreateAdminCourseCommand, CreateAdminGameCommand, CreateAdminGameListingCommand, CreateAdminGameVersionCommand, CreateAdminInstitutionCommand, CreateAdminInstructorCommand, LinkAdminInstructorAccountCommand, LinkAdminPublisherMemberCommand, CreateAdminPublisherCommand, CreateAdminTaxonomyTermCommand, GetAdminAcquisitionCodeListQuery, GetAdminAcquisitionListQuery, GetAdminAcquisitionReportQuery, GetAdminSectionGameListingListQuery, GetAdminSectionGameListingQuery, GetAdminSectionListQuery, GetAdminGameListQuery, GetAdminGameVersionOptionsQuery, GetAdminGameListingListQuery, GetAdminGameQuery, GetAdminInstructorListQuery, GetAdminInstructorQuery, GetAdminLicenseListQuery, GetAdminPaymentAttemptListQuery, GetAdminPublisherListQuery, GetAdminPublisherQuery, GetAdminTaxonomyTermListQuery, GetAdminUserListQuery, UpdateAdminSectionCommand, UpdateAdminSectionGameListingCommand, UpdateAdminCourseCommand, UpdateAdminGameCommand, UpdateAdminGameVersionCommand, UpdateAdminInstitutionCommand, UpdateAdminInstructorCommand, UpdateAdminPublisherCommand, UpdateAdminPublicGameListingCommand, UpdateAdminTaxonomyTermCommand],
})
export class AdminFeatureModule {}