import { Module } from '@nestjs/common';

import { AcquisitionModule } from '../../core/feature/acquisition/acquisition.module';
import { CatalogModule as CatalogFeatureModule } from '../../core/feature/catalog/catalog.module';
import { GameModule } from '../../core/feature/game/game.module';
import { SupportModule } from '../../core/feature/support/support.module';
import { GameDocumentsController } from './game.documents.controller';
import { UserController } from './user.controller';
import { UserSupportController } from './user.support.controller';

@Module({
	imports: [CatalogFeatureModule, GameModule, AcquisitionModule, SupportModule],
	controllers: [GameDocumentsController, UserController, UserSupportController],
})
export class UserModule {}