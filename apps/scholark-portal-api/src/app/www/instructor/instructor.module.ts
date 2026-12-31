import { Module } from '@nestjs/common';

import { EducationModule } from '../../core/feature/education/education.module';
import { GradingModule } from '../../core/feature/grading/grading.module';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { InstructorAuthGuard } from './instructor.auth.guard';
import { InstructorController } from './instructor.controller';
import { InstructorInvitationController } from './instructor.invitation.controller';

@Module({
	imports: [EducationModule, GradingModule],
	controllers: [InstructorController, InstructorInvitationController],
	providers: [InstructorAuthGuard, SessionAuthGuard],
})
export class InstructorModule {}