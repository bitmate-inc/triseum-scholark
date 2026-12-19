import { Module } from '@nestjs/common';

import { AdminAuthGuard } from './admin.auth.guard';
import { AdminBillingController } from './admin.billing.controller';
import { AdminCatalogController } from './admin.catalog.controller';
import { AdminController } from './admin.controller';
import { AdminEducationController } from './admin.education.controller';
import { AdminGameDocumentsController } from './admin.game.documents.controller';
import { AdminInstructorAccountController } from './admin.instructor.account.controller';
import { AdminPublisherMemberController } from './admin.publisher.member.controller';
import { AdminSupportController } from './admin.support.controller';

@Module({
	controllers: [AdminController, AdminBillingController, AdminCatalogController, AdminEducationController, AdminGameDocumentsController, AdminInstructorAccountController, AdminPublisherMemberController, AdminSupportController],
	providers: [AdminAuthGuard],
})
export class AdminModule {}