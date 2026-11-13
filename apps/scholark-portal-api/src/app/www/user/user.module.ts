import { Module } from '@nestjs/common';

import { UserController } from './user.controller';
import { UserSupportController } from './user.support.controller';

@Module({
	controllers: [UserController, UserSupportController],
})
export class UserModule {}