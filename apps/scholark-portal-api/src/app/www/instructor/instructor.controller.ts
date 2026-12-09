import {
	BadRequestException,
	Body,
	Controller,
	Get,
	Header,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiTags,
} from '@nestjs/swagger';

import { CreateSectionGameGradingRuleCommand } from '../../core/feature/education/command/create.section.game.grading.rule.command';
import { CreateSectionInviteCommand } from '../../core/feature/education/command/create.section.invite.command';
import {
	GetInstructorProfileQuery,
	GetInstructorSectionListQuery,
	GetInstructorSectionQuery,
} from '../../core/feature/education/query/get.instructor.portal.query';
import { GetInstructorPowerScoreQuery } from '../../core/feature/education/query/get.instructor.power.score.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { InstructorAuthGuard } from './instructor.auth.guard';
import {
	CreateInstructorSectionGameGradingRuleRequestDto,
	InstructorPowerScoreEntryResponseDto,
	InstructorProfileResponseDto,
	InstructorSectionGameGradingRuleResponseDto,
	InstructorSectionInviteResponseDto,
	InstructorSectionListResponseDto,
	InstructorSectionResponseDto,
	InstructorSectionRosterQueryDto,
} from './instructor.dto';

@ApiTags('Instructor Portal')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, InstructorAuthGuard)
@Controller('api/v1/instructor/me')
export class InstructorController {

	constructor(
		private readonly getInstructorProfileQuery: GetInstructorProfileQuery,
		private readonly getInstructorSectionListQuery: GetInstructorSectionListQuery,
		private readonly getInstructorSectionQuery: GetInstructorSectionQuery,
		private readonly getInstructorPowerScoreQuery: GetInstructorPowerScoreQuery,
		private readonly createSectionGameGradingRuleCommand: CreateSectionGameGradingRuleCommand,
		private readonly createSectionInviteCommand: CreateSectionInviteCommand,
	) {}

	@Get()
	@ApiOkResponse({ type: InstructorProfileResponseDto })
	async getProfile(@AuthSession() session: AuthSessionData): Promise<InstructorProfileResponseDto> {
		const instructor = await this.getInstructorProfileQuery.execute(session.user.id);
		if (!instructor) {
			throw new NotFoundException();
		}

		return InstructorProfileResponseDto.fromEntity(instructor);
	}

	@Get('sections')
	@ApiOkResponse({ type: InstructorSectionListResponseDto })
	async getSectionList(@AuthSession() session: AuthSessionData): Promise<InstructorSectionListResponseDto> {
		const result = await this.getInstructorSectionListQuery.execute(session.user.id);
		return InstructorSectionListResponseDto.fromQueryResult(result);
	}

	@Get('sections/:sectionId')
	@ApiOkResponse({ type: InstructorSectionResponseDto })
	@ApiNotFoundResponse({ description: 'Section not found' })
	async getSection(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Query() query: InstructorSectionRosterQueryDto,
	): Promise<InstructorSectionResponseDto> {
		if (query.studentId && !query.listingId) {
			throw new BadRequestException('A game listing is required when fetching a student.');
		}
		const result = await this.getInstructorSectionQuery.execute(session.user.id, sectionId, query);
		if (!result) {
			throw new NotFoundException();
		}

		return InstructorSectionResponseDto.fromQueryResult(result);
	}

	@Get('sections/:sectionId/game-listings/:listingId/power-score-leaderboard')
	@ApiOkResponse({ type: [InstructorPowerScoreEntryResponseDto] })
	@Header('Cache-Control', 'no-store')
	async getPowerScoreLeaderboard(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('listingId', ParseUUIDPipe) listingId: string,
		@Query('sectionIndex') sectionIndex: string,
	): Promise<InstructorPowerScoreEntryResponseDto[]> {
		const leaderboard = await this.getInstructorPowerScoreQuery.execute(
			session.user.id, sectionId, listingId, sectionIndex,
		);
		if (!leaderboard) {
			throw new NotFoundException();
		}
		return leaderboard;
	}

	@Post('sections/:sectionId/game-listings/:sectionGameListingId/invite')
	@Header('Cache-Control', 'no-store')
	@ApiCreatedResponse({ type: InstructorSectionInviteResponseDto })
	async createSectionInvite(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('sectionGameListingId', ParseUUIDPipe) sectionGameListingId: string,
	): Promise<InstructorSectionInviteResponseDto> {
		return this.createSectionInviteCommand.execute(session.user.id, sectionId, sectionGameListingId);
	}

	@Post('sections/:sectionId/game-listings/:sectionGameListingId/grading-rules')
	@ApiCreatedResponse({ type: InstructorSectionGameGradingRuleResponseDto })
	async createSectionGameGradingRule(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('sectionGameListingId', ParseUUIDPipe) sectionGameListingId: string,
		@Body() body: CreateInstructorSectionGameGradingRuleRequestDto,
	): Promise<InstructorSectionGameGradingRuleResponseDto> {
		const gradingRule = await this.createSectionGameGradingRuleCommand.execute({
			sectionGameListingId,
			sectionId,
			config: body,
			userId: session.user.id,
		});

		return InstructorSectionGameGradingRuleResponseDto.fromEntity(gradingRule);
	}

}
