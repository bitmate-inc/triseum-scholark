import {
	Body,
	Controller,
	Get,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiConflictResponse,
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiForbiddenResponse,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
} from '@nestjs/swagger';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import { CreateAdminGameCommand } from '../../core/feature/admin/command/create.admin.game.command';
import { CreateAdminGameListingCommand } from '../../core/feature/admin/command/create.admin.game.listing.command';
import { CreateAdminGameVersionCommand } from '../../core/feature/admin/command/create.admin.game.version.command';
import { CreateAdminPublisherCommand } from '../../core/feature/admin/command/create.admin.publisher.command';
import { CreateAdminTaxonomyTermCommand } from '../../core/feature/admin/command/create.admin.taxonomy.term.command';
import { UpdateAdminGameCommand } from '../../core/feature/admin/command/update.admin.game.command';
import { UpdateAdminGameVersionCommand } from '../../core/feature/admin/command/update.admin.game.version.command';
import { UpdateAdminPublicGameListingCommand } from '../../core/feature/admin/command/update.admin.public.game.listing.command';
import { UpdateAdminPublisherCommand } from '../../core/feature/admin/command/update.admin.publisher.command';
import { UpdateAdminTaxonomyTermCommand } from '../../core/feature/admin/command/update.admin.taxonomy.term.command';
import { GetAdminGameListingListQuery } from '../../core/feature/admin/query/get.admin.game.listing.query';
import { GetAdminGameListQuery, GetAdminGameQuery } from '../../core/feature/admin/query/get.admin.game.query';
import { GetAdminGameVersionOptionsQuery } from '../../core/feature/admin/query/get.admin.game.version.options.query';
import { GetAdminPublisherListQuery, GetAdminPublisherQuery } from '../../core/feature/admin/query/get.admin.publisher.query';
import { GetAdminTaxonomyTermListQuery } from '../../core/feature/admin/query/get.admin.taxonomy.term.query';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { AdminAuthGuard } from './admin.auth.guard';
import {
	GetAdminGameListQueryDto,
	GetAdminGameListResponseDto,
	GetAdminGameResponseDto,
	GetAdminGameVersionOptionsResponseDto
} from './admin.game.dto';
import { CreateAdminGameRequestDto, UpdateAdminGameRequestDto } from './admin.game.mutation.dto';
import { GetAdminGameListingListQueryDto, GetAdminGameListingListResponseDto } from './admin.game-listing.dto';
import { CreateAdminPublicGameListingRequestDto, UpdateAdminPublicGameListingRequestDto } from './admin.game-listing.mutation.dto';
import { CreateAdminGameVersionRequestDto, UpdateAdminGameVersionRequestDto } from './admin.game-version.mutation.dto';
import {
	GetAdminPublisherListQueryDto,
	GetAdminPublisherListResponseDto,
	GetAdminPublisherResponseDto,
} from './admin.publisher.dto';
import { CreateAdminPublisherRequestDto, UpdateAdminPublisherRequestDto } from './admin.publisher.mutation.dto';
import {
	AdminTaxonomyTermResponseDto,
	GetAdminTaxonomyTermListQueryDto,
	GetAdminTaxonomyTermListResponseDto
} from './admin.taxonomy.dto';
import { CreateAdminTaxonomyTermRequestDto, UpdateAdminTaxonomyTermRequestDto } from './admin.taxonomy.mutation.dto';

@ApiTags('Admin')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'An administrator account is required' })
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin')
export class AdminCatalogController {

	constructor(
		private readonly createAdminGameCommand: CreateAdminGameCommand,
		private readonly createAdminGameListingCommand: CreateAdminGameListingCommand,
		private readonly createAdminGameVersionCommand: CreateAdminGameVersionCommand,
		private readonly createAdminPublisherCommand: CreateAdminPublisherCommand,
		private readonly createAdminTaxonomyTermCommand: CreateAdminTaxonomyTermCommand,
		private readonly getAdminGameListQuery: GetAdminGameListQuery,
		private readonly getAdminGameVersionOptionsQuery: GetAdminGameVersionOptionsQuery,
		private readonly getAdminGameListingListQuery: GetAdminGameListingListQuery,
		private readonly getAdminGameQuery: GetAdminGameQuery,
		private readonly getAdminPublisherListQuery: GetAdminPublisherListQuery,
		private readonly getAdminPublisherQuery: GetAdminPublisherQuery,
		private readonly getAdminTaxonomyTermListQuery: GetAdminTaxonomyTermListQuery,
		private readonly updateAdminGameCommand: UpdateAdminGameCommand,
		private readonly updateAdminGameVersionCommand: UpdateAdminGameVersionCommand,
		private readonly updateAdminPublicGameListingCommand: UpdateAdminPublicGameListingCommand,
		private readonly updateAdminPublisherCommand: UpdateAdminPublisherCommand,
		private readonly updateAdminTaxonomyTermCommand: UpdateAdminTaxonomyTermCommand,
	) {}

	@Get('publishers')
	@ApiOperation({ operationId: 'admin_getPublisherList', summary: 'List publishers for portal administration' })
	@ApiOkResponse({ type: GetAdminPublisherListResponseDto })
	async getPublisherList(
		@Query() query: GetAdminPublisherListQueryDto,
	): Promise<GetAdminPublisherListResponseDto> {
		const result = await this.getAdminPublisherListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminPublisherListResponseDto.fromQueryResult(result);
	}

	@Post('publishers')
	@ApiOperation({ operationId: 'admin_createPublisher', summary: 'Create a publisher for portal administration' })
	@ApiCreatedResponse({ type: GetAdminPublisherResponseDto })
	@ApiConflictResponse({ description: 'A publisher with this slug already exists' })
	async createPublisher(
		@Body() body: CreateAdminPublisherRequestDto,
	): Promise<GetAdminPublisherResponseDto> {
		const publisher = await this.createAdminPublisherCommand.execute(body);
		const result = await this.getAdminPublisherQuery.execute({ filterBy: { id: publisher.id } });
		if (!result.publisher) {
			throw new NotFoundException('Publisher not found');
		}
		return GetAdminPublisherResponseDto.fromQueryResult({ ...result, publisher });
	}

	@Patch('publishers/:id')
	@ApiOperation({ operationId: 'admin_updatePublisher', summary: 'Update a publisher profile for portal administration' })
	@ApiOkResponse({ type: GetAdminPublisherResponseDto })
	@ApiConflictResponse({ description: 'A publisher with this slug already exists' })
	@ApiNotFoundResponse({ description: 'Publisher not found' })
	async updatePublisher(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminPublisherRequestDto,
	): Promise<GetAdminPublisherResponseDto> {
		const publisher = await this.updateAdminPublisherCommand.execute(id, body);
		const result = await this.getAdminPublisherQuery.execute({ filterBy: { id } });
		if (!result.publisher) {
			throw new NotFoundException('Publisher not found');
		}
		return GetAdminPublisherResponseDto.fromQueryResult({ ...result, publisher });
	}

	@Get('publishers/:id')
	@ApiOperation({ operationId: 'admin_getPublisherById', summary: 'Get a publisher and its game catalog for portal administration' })
	@ApiOkResponse({ type: GetAdminPublisherResponseDto })
	@ApiNotFoundResponse({ description: 'Publisher not found' })
	async getPublisherById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetAdminPublisherResponseDto> {
		const result = await this.getAdminPublisherQuery.execute({ filterBy: { id } });
		if (!result.publisher) {
			throw new NotFoundException('Publisher not found');
		}

		return GetAdminPublisherResponseDto.fromQueryResult({
			gameList: result.gameList,
			gameVersionList: result.gameVersionList,
			memberList: result.memberList,
			publisher: result.publisher,
		});
	}

	@Get('game-version-options')
	@ApiOkResponse({ type: GetAdminGameVersionOptionsResponseDto })
	async getGameVersionOptions(@Query() query: GetListRequestQueryParamsDto): Promise<GetAdminGameVersionOptionsResponseDto> {
		return GetAdminGameVersionOptionsResponseDto.fromQueryResult(await this.getAdminGameVersionOptionsQuery.execute(query.pagination));
	}

	@Get('games')
	@ApiOperation({ operationId: 'admin_getGameList', summary: 'List games for portal administration' })
	@ApiOkResponse({ type: GetAdminGameListResponseDto })
	async getGameList(
		@Query() query: GetAdminGameListQueryDto,
	): Promise<GetAdminGameListResponseDto> {
		const result = await this.getAdminGameListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminGameListResponseDto.fromQueryResult(result);
	}

	@Post('games')
	@ApiOperation({ operationId: 'admin_createGame', summary: 'Create a game for portal administration' })
	@ApiCreatedResponse({ type: GetAdminGameResponseDto })
	@ApiConflictResponse({ description: 'A game with this slug already exists' })
	@ApiNotFoundResponse({ description: 'Publisher not found' })
	async createGame(
		@Body() body: CreateAdminGameRequestDto,
	): Promise<GetAdminGameResponseDto> {
		const game = await this.createAdminGameCommand.execute({
			...body,
			publishedAt: body.publishedAt ? new Date(body.publishedAt) : undefined,
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id: game.id } });
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game });
	}

	@Patch('games/:id')
	@ApiOperation({ operationId: 'admin_updateGame', summary: 'Update a game profile for portal administration' })
	@ApiOkResponse({ type: GetAdminGameResponseDto })
	@ApiConflictResponse({ description: 'A game with this slug already exists' })
	@ApiNotFoundResponse({ description: 'Game not found' })
	async updateGame(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminGameRequestDto,
	): Promise<GetAdminGameResponseDto> {
		const game = await this.updateAdminGameCommand.execute(id, {
			...body,
			publishedAt: body.publishedAt === undefined ? undefined : body.publishedAt === null ? null : new Date(body.publishedAt),
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game });
	}

	@Post('games/:id/versions')
	@ApiOperation({ operationId: 'admin_createGameVersion', summary: 'Create an immutable publisher version for a game' })
	@ApiCreatedResponse({ type: GetAdminGameResponseDto })
	@ApiConflictResponse({ description: 'Publisher version already exists' })
	@ApiNotFoundResponse({ description: 'Game not found' })
	async createGameVersion(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: CreateAdminGameVersionRequestDto,
	): Promise<GetAdminGameResponseDto> {
		await this.createAdminGameVersionCommand.execute({
			description: body.description,
			gameId: id,
			publishedAt: body.publishedAt ? new Date(body.publishedAt) : undefined,
			progressStructure: body.progressStructure,
			publisherVersion: body.publisherVersion,
			supportedUntil: body.supportedUntil,
			runUrl: body.runUrl,
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		if (!result.game) {
			throw new NotFoundException('Game not found.');
		}
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game: result.game });
	}

	@Patch('games/:id/versions/:versionId')
	@ApiOperation({ operationId: 'admin_updateGameVersion', summary: 'Update a game version, including published versions' })
	@ApiOkResponse({ type: GetAdminGameResponseDto })
	@ApiConflictResponse({ description: 'The version changed since it was opened or its publisher version conflicts' })
	@ApiNotFoundResponse({ description: 'Game version not found' })
	async updateGameVersion(
		@Param('id', ParseUUIDPipe) id: string,
		@Param('versionId', ParseUUIDPipe) versionId: string,
		@Body() body: UpdateAdminGameVersionRequestDto,
	): Promise<GetAdminGameResponseDto> {
		const { publishedAt, progressStructure, ...fields } = body;
		await this.updateAdminGameVersionCommand.execute(id, versionId, {
			...fields,
			...(progressStructure === undefined ? {} : { progressStructure }),
			...(publishedAt === undefined ? {} : { publishedAt: publishedAt === null ? null : new Date(publishedAt) }),
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		if (!result.game) {
			throw new NotFoundException('Game not found.');
		}
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game: result.game });
	}

	@Post('games/:id/public-listings')
	@ApiOperation({ operationId: 'admin_createPublicGameListing', summary: 'Create a public listing for a game version' })
	@ApiCreatedResponse({ type: GetAdminGameResponseDto })
	@ApiNotFoundResponse({ description: 'Game or version not found' })
	async createPublicGameListing(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: CreateAdminPublicGameListingRequestDto,
	): Promise<GetAdminGameResponseDto> {
		await this.createAdminGameListingCommand.createPublic({
			available: body.available,
			endAt: body.endAt ? new Date(body.endAt) : undefined,
			gameId: id,
			gameVersionId: body.gameVersionId,
			priceGroupList: body.priceGroupList,
			publishedAt: body.publishedAt ? new Date(body.publishedAt) : undefined,
			startAt: body.startAt ? new Date(body.startAt) : undefined,
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		if (!result.game) {
			throw new NotFoundException('Game not found.');
		}
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game: result.game });
	}

	@Patch('games/:id/public-listings/:listingId')
	@ApiOperation({ operationId: 'admin_updatePublicGameListing', summary: 'Update a public listing' })
	@ApiOkResponse({ type: GetAdminGameResponseDto })
	@ApiNotFoundResponse({ description: 'Public listing not found for this game' })
	async updatePublicGameListing(
		@Param('id', ParseUUIDPipe) id: string,
		@Param('listingId', ParseUUIDPipe) listingId: string,
		@Body() body: UpdateAdminPublicGameListingRequestDto,
	): Promise<GetAdminGameResponseDto> {
		const { endAt, publishedAt, startAt, ...fields } = body;
		await this.updateAdminPublicGameListingCommand.execute(id, listingId, {
			...fields,
			...(endAt === undefined ? {} : { endAt: endAt === null ? null : new Date(endAt) }),
			...(publishedAt === undefined ? {} : { publishedAt: publishedAt === null ? null : new Date(publishedAt) }),
			...(startAt === undefined ? {} : { startAt: new Date(startAt) }),
		});
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		if (!result.game) {
			throw new NotFoundException('Game not found.');
		}
		return GetAdminGameResponseDto.fromQueryResult({ ...result, game: result.game });
	}

	@Get('games/:id')
	@ApiOperation({ operationId: 'admin_getGameById', summary: 'Get a game and catalog listings for portal administration' })
	@ApiOkResponse({ type: GetAdminGameResponseDto })
	@ApiNotFoundResponse({ description: 'Game not found' })
	async getGameById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetAdminGameResponseDto> {
		const result = await this.getAdminGameQuery.execute({ filterBy: { id } });
		if (!result.game) {
			throw new NotFoundException('Game not found');
		}

		return GetAdminGameResponseDto.fromQueryResult({
			game: result.game,
			gameCustomizationList: result.gameCustomizationList,
			gameVersionList: result.gameVersionList,
			publicGameListingList: result.publicGameListingList,
		});
	}

	@Get('game-listings')
	@ApiOperation({ operationId: 'admin_getGameListingList', summary: 'List game listings for portal administration' })
	@ApiOkResponse({ type: GetAdminGameListingListResponseDto })
	async getGameListingList(
		@Query() query: GetAdminGameListingListQueryDto,
	): Promise<GetAdminGameListingListResponseDto> {
		const result = await this.getAdminGameListingListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminGameListingListResponseDto.fromQueryResult(result);
	}

	@Get('taxonomy')
	@ApiOperation({ operationId: 'admin_getTaxonomyTermList', summary: 'List taxonomy terms for portal administration' })
	@ApiOkResponse({ type: GetAdminTaxonomyTermListResponseDto })
	async getTaxonomyTermList(
		@Query() query: GetAdminTaxonomyTermListQueryDto,
	): Promise<GetAdminTaxonomyTermListResponseDto> {
		const result = await this.getAdminTaxonomyTermListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminTaxonomyTermListResponseDto.fromQueryResult(result);
	}

	@Get('taxonomy/:id/usage')
	@ApiOperation({ operationId: 'admin_getTaxonomyUsage', summary: 'Preview games and sections using a taxonomy term' })
	getTaxonomyUsage(@Param('id', ParseUUIDPipe) id: string, @Query() query: GetListRequestQueryParamsDto) {
		return this.getAdminTaxonomyTermListQuery.getUsage(id, query.offset, query.limit);
	}

	@Post('taxonomy')
	@ApiOperation({ operationId: 'admin_createTaxonomyTerm', summary: 'Create a taxonomy term for portal administration' })
	@ApiCreatedResponse({ type: AdminTaxonomyTermResponseDto })
	@ApiConflictResponse({ description: 'A term with this type and slug already exists' })
	async createTaxonomyTerm(
		@Body() body: CreateAdminTaxonomyTermRequestDto,
	): Promise<AdminTaxonomyTermResponseDto> {
		const taxonomyTerm = await this.createAdminTaxonomyTermCommand.execute(body);
		return AdminTaxonomyTermResponseDto.fromEntity(taxonomyTerm);
	}

	@Patch('taxonomy/:id')
	@ApiOperation({ operationId: 'admin_updateTaxonomyTerm', summary: 'Update a taxonomy term for portal administration' })
	@ApiOkResponse({ type: AdminTaxonomyTermResponseDto })
	@ApiConflictResponse({ description: 'A term with this type and slug already exists' })
	@ApiNotFoundResponse({ description: 'Taxonomy term not found' })
	async updateTaxonomyTerm(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminTaxonomyTermRequestDto,
	): Promise<AdminTaxonomyTermResponseDto> {
		const taxonomyTerm = await this.updateAdminTaxonomyTermCommand.execute(id, body);
		return AdminTaxonomyTermResponseDto.fromEntity(taxonomyTerm);
	}

}
