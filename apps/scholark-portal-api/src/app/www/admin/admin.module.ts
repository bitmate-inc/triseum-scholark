import { Module } from '@nestjs/common';

import { AdminFeatureModule } from '../../core/feature/admin/admin.module';
import { CatalogModule as CatalogFeatureModule } from '../../core/feature/catalog/catalog.module';
import { EducationModule } from '../../core/feature/education/education.module';
import { GameModule } from '../../core/feature/game/game.module';
import { SupportModule } from '../../core/feature/support/support.module';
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
	imports: [AdminFeatureModule, EducationModule, GameModule, CatalogFeatureModule, SupportModule],
	controllers: [AdminController, AdminBillingController, AdminCatalogController, AdminEducationController, AdminGameDocumentsController, AdminInstructorAccountController, AdminPublisherMemberController, AdminSupportController],
	providers: [AdminAuthGuard],
})
export class AdminModule {}