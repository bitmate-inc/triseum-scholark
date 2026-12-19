import { Module } from '@nestjs/common';

import { GameDocumentsController } from './game.documents.controller';
import { UserController } from './user.controller';
import { UserSupportController } from './user.support.controller';

@Module({
	controllers: [GameDocumentsController, UserController, UserSupportController],
})
export class UserModule {}