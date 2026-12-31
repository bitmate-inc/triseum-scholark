import {
	BadRequestException,
	Body,
	Controller,
	Get,
	Header,
	Headers,
	HttpCode,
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

import { CreateSectionInviteCommand } from '../../core/feature/education/command/create.section.invite.command';
import { EmailSectionAcquisitionLinkCommand } from '../../core/feature/education/command/email.section.acquisition.link.command';
import { GetInstructorAcquisitionLinksQuery } from '../../core/feature/education/query/get.instructor.acquisition.links.query';
import {
	GetInstructorProfileQuery,
	GetInstructorSectionListQuery,
	GetInstructorSectionQuery,
} from '../../core/feature/education/query/get.instructor.portal.query';
import { GetInstructorProgressStatisticsQuery } from '../../core/feature/education/query/get.instructor.progress.statistics.query';
import { CreateSectionGameGradingRuleCommand } from '../../core/feature/grading/command/create.section.game.grading.rule.command';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { InstructorAuthGuard } from './instructor.auth.guard';
import {
	EmailSectionAcquisitionLinkRequestDto,
	InstructorProfileResponseDto,
	InstructorSectionGameGradingRuleResponseDto,
	InstructorSectionInviteResponseDto,
	InstructorSectionListQueryDto,
	InstructorSectionListResponseDto,
	InstructorSectionResponseDto,
	InstructorSectionRosterQueryDto,
	SaveInstructorLevelGradingRuleRequestDto,
} from './instructor.dto';

@ApiTags('Instructor Portal')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, InstructorAuthGuard)
@Controller('api/v1/instructor/me')
export class InstructorController {

	constructor(
		private readonly getInstructorProfileQuery: GetInstructorProfileQuery,
		private readonly getInstructorSectionListQuery: GetInstructorSectionListQuery,
		private readonly getInstructorProgressStatisticsQuery: GetInstructorProgressStatisticsQuery,
		private readonly getInstructorAcquisitionLinksQuery: GetInstructorAcquisitionLinksQuery,
		private readonly getInstructorSectionQuery: GetInstructorSectionQuery,
		private readonly createSectionGameGradingRuleCommand: CreateSectionGameGradingRuleCommand,
		private readonly createSectionInviteCommand: CreateSectionInviteCommand,
		private readonly emailSectionAcquisitionLinkCommand: EmailSectionAcquisitionLinkCommand,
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
	async getSectionList(
		@AuthSession() session: AuthSessionData,
		@Query() query: InstructorSectionListQueryDto,
	): Promise<InstructorSectionListResponseDto> {
		const result = await this.getInstructorSectionListQuery.execute(session.user.id, {
			page: query.page, search: query.search, term: query.term, sectionId: query.sectionId,
		});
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

	@Get('sections/:sectionId/game-listings/:listingId/progress-statistics')
	async getProgressStatistics(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('listingId', ParseUUIDPipe) listingId: string,
	) {
		const result = await this.getInstructorProgressStatisticsQuery.execute(session.user.id, sectionId, listingId);
		if (!result) throw new NotFoundException();
		return result;
	}

	@Get('sections/:sectionId/game-listings/:listingId/acquisition-links')
	@Header('Cache-Control', 'no-store')
	async getAcquisitionLinks(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('listingId', ParseUUIDPipe) listingId: string,
	) {
		const result = await this.getInstructorAcquisitionLinksQuery.execute(session.user.id, sectionId, listingId);
		if (!result) throw new NotFoundException();
		return result;
	}

	@Post('sections/:sectionId/game-listings/:listingId/acquisition-email')
	@HttpCode(204)
	@Header('Cache-Control', 'no-store')
	async emailAcquisitionLink(
		@AuthSession() session: AuthSessionData,
		@Param('sectionId', ParseUUIDPipe) sectionId: string,
		@Param('listingId', ParseUUIDPipe) listingId: string,
		@Headers('origin') origin: string | undefined,
		@Body() body: EmailSectionAcquisitionLinkRequestDto,
	): Promise<void> {
		await this.emailSectionAcquisitionLinkCommand.execute({ userId: session.user.id, sectionId, listingId, origin, ...body });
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
		@Body() body: SaveInstructorLevelGradingRuleRequestDto,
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
