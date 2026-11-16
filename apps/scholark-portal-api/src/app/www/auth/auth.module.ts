import { Module } from '@nestjs/common';

import { AuthController } from './auth.controller';
import { GetUserRolesQuery } from './get.user.roles.query';

@Module({
	controllers: [AuthController],
	providers: [GetUserRolesQuery],
})
export class AuthModule {}