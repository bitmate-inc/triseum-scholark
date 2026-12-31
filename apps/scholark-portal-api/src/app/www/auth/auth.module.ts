import { Module } from '@nestjs/common';

import { AccountAccessModule } from '../../core/feature/account/account.access.module';
import { AuthController } from './auth.controller';

@Module({
	imports: [AccountAccessModule],
	controllers: [AuthController],
})
export class AuthModule {}
