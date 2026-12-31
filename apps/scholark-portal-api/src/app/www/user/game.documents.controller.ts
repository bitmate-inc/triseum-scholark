import {
	Body,
	Controller,
	Get,
	Header,
	HttpCode,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	UseGuards
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

import { AcceptGameAgreementCommand } from '../../core/feature/game/command/accept.game.agreement.command';
import { GetGameResourceListQuery } from '../../core/feature/game/query/get.game.resource.list.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';

class AcceptAgreementDto {

	@IsUUID()
	revisionId!: string;

}

@ApiTags('Game Documents')
@Controller('api/v1')
export class GameDocumentsController {

	constructor(
		private readonly acceptCommand: AcceptGameAgreementCommand,
		private readonly getGameResourceListQuery: GetGameResourceListQuery,
	) {}

	@Get('catalog/game/:slug/resources')
	publicResources(
		@Param('slug') slug: string,
		@Query('versionId', new ParseUUIDPipe({ optional: true })) versionId?: string,
	) {
		return this.getGameResourceListQuery.publicResources(slug, versionId);
	}

	@ApiCookieAuth()
	@UseGuards(SessionAuthGuard)
	@Header('Cache-Control', 'no-store')
	@Get('user/me/library/:licenseId/documents')
	licenseDocuments(@AuthSession() session: AuthSessionData, @Param('licenseId', ParseUUIDPipe) licenseId: string) {
		return this.getGameResourceListQuery.licenseDocuments(session.user.id, licenseId);
	}

	@ApiCookieAuth()
	@UseGuards(SessionAuthGuard)
	@Header('Cache-Control', 'no-store')
	@HttpCode(204)
	@Post('user/me/library/:licenseId/agreement')
	acceptAgreement(
		@AuthSession() session: AuthSessionData,
		@Param('licenseId', ParseUUIDPipe) licenseId: string,
		@Body() input: AcceptAgreementDto,
	) {
		return this.acceptCommand.execute(session.user.id, licenseId, input.revisionId);
	}

	@ApiCookieAuth()
	@UseGuards(SessionAuthGuard)
	@Header('Cache-Control', 'no-store')
	@Get('instructor/listings/:listingId/resources')
	instructorResources(@AuthSession() session: AuthSessionData, @Param('listingId', ParseUUIDPipe) listingId: string) {
		return this.getGameResourceListQuery.instructorResources(session.user.id, listingId);
	}

}
