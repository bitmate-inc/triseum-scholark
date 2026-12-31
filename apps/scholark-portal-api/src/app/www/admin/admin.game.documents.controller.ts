import {
	Body,
	Controller,
	Get,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	UseGuards
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import {
	IsBoolean,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	IsUUID,
	MaxLength,
	Min,
	ValidateIf
} from 'class-validator';

import { AssignGameAgreementCommand } from '../../core/feature/game/command/assign.game.agreement.command';
import { SaveGameAgreementCommand } from '../../core/feature/game/command/save.game.agreement.command';
import { SaveGameResourceCommand } from '../../core/feature/game/command/save.game.resource.command';
import { gameResourceAudiences, gameResourceTypes } from '../../core/feature/game/model/game.resource.entity';
import { GetGameAgreementQuery } from '../../core/feature/game/query/get.game.agreement.query';
import { GetGameResourceListQuery, type ResourceInput } from '../../core/feature/game/query/get.game.resource.list.query';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { AdminAuthGuard } from './admin.auth.guard';

class ResourceRequestDto implements ResourceInput {

	@IsOptional()
	@IsUUID()
	gameVersionId?: string | null;

	@IsString()
	@MaxLength(200)
	title!: string;

	@IsOptional()
	@IsString()
	@MaxLength(4000)
	description?: string;

	@IsString()
	@MaxLength(160)
	group!: string;

	@IsString()
	@MaxLength(2048)
	url!: string;

	@IsIn(gameResourceTypes)
	type!: ResourceInput['type'];

	@IsIn(gameResourceAudiences)
	audience!: ResourceInput['audience'];

	@IsInt()
	@Min(0)
	sortOrder!: number;

	@IsBoolean()
	published!: boolean;

}

class AgreementRequestDto {

	@IsString()
	@MaxLength(200)
	title!: string;

	@IsString()
	@MaxLength(120)
	version!: string;

	@IsString()
	@MaxLength(2048)
	documentUrl!: string;

	@IsBoolean()
	published!: boolean;

}

class AgreementAssignmentDto {

	@ValidateIf((_object, value) => value !== null)
	@IsUUID()
	revisionId!: string | null;

}

@ApiTags('Admin Game Documents')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin')
export class AdminGameDocumentsController {

	constructor(
		private readonly saveResourceCommand: SaveGameResourceCommand,
		private readonly saveAgreementCommand: SaveGameAgreementCommand,
		private readonly assignAgreementCommand: AssignGameAgreementCommand,
		private readonly getGameResourceListQuery: GetGameResourceListQuery,
		private readonly getGameAgreementQuery: GetGameAgreementQuery,
	) {}

	@Get('games/:gameId/resources')
	resources(@Param('gameId', ParseUUIDPipe) gameId: string) {
		return this.getGameResourceListQuery.adminResources(gameId);
	}

	@Post('games/:gameId/resources')
	createResource(@Param('gameId', ParseUUIDPipe) gameId: string, @Body() input: ResourceRequestDto) {
		return this.saveResourceCommand.execute(gameId, input);
	}

	@Put('games/:gameId/resources/:id')
	updateResource(@Param('gameId', ParseUUIDPipe) gameId: string, @Param('id', ParseUUIDPipe) id: string, @Body() input: ResourceRequestDto) {
		return this.saveResourceCommand.execute(gameId, input, id);
	}

	@Get('publishers/:publisherId/agreements')
	agreements(@Param('publisherId', ParseUUIDPipe) publisherId: string) {
		return this.getGameAgreementQuery.adminAgreements(publisherId);
	}

	@Post('publishers/:publisherId/agreements')
	createAgreement(@Param('publisherId', ParseUUIDPipe) publisherId: string, @Body() input: AgreementRequestDto) {
		return this.saveAgreementCommand.execute(publisherId, input);
	}

	@Put('publishers/:publisherId/agreements/:id')
	updateAgreement(@Param('publisherId', ParseUUIDPipe) publisherId: string, @Param('id', ParseUUIDPipe) id: string, @Body() input: AgreementRequestDto) {
		return this.saveAgreementCommand.execute(publisherId, input, id);
	}

	@Get('games/:gameId/versions/:versionId/agreement')
	agreement(@Param('gameId', ParseUUIDPipe) gameId: string, @Param('versionId', ParseUUIDPipe) versionId: string) {
		return this.getGameAgreementQuery.versionAgreement(gameId, versionId);
	}

	@Put('games/:gameId/versions/:versionId/agreement')
	assignAgreement(@Param('gameId', ParseUUIDPipe) gameId: string, @Param('versionId', ParseUUIDPipe) versionId: string, @Body() input: AgreementAssignmentDto) {
		return this.assignAgreementCommand.execute(gameId, versionId, input.revisionId);
	}

}
