import {
	Body,
	Controller,
	Get,
	HttpCode,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	UnprocessableEntityException,
	UseGuards,
} from '@nestjs/common';
import {
	ApiCookieAuth,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiTags,
} from '@nestjs/swagger';

import { CreateGameCheckoutCommand,CreateSectionGameListingCheckoutCommandData } from '../../core/feature/acquisition/command/create.game.checkout.command';
import { RedeemAcquisitionCodeCommand, RedeemAcquisitionCodeCommandData } from '../../core/feature/acquisition/command/redeem.acquisition.code.command';
import {
	GetCatalogSectionGameListingListQuery,
	GetCatalogSectionGameListingQuery,
} from '../../core/feature/catalog/query/get.catalog.section-game-listing.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { GameCheckoutResponseDto } from './game.dto';
import {
	GetSectionGameListingListQueryDto,
	GetSectionGameListingListResponseDto,
	GetSectionGameListingResponseDto,
	RedeemAcquisitionCodeRequestDto,
	RedeemAcquisitionCodeResponseDto,
} from './section-game-listing.dto';

@ApiTags('Catalog Section Game Listings')
@Controller('api/v1/catalog/section-game-listing')
export class SectionGameListingController {

	constructor(
		private readonly createGameCheckoutCommand: CreateGameCheckoutCommand,
		private readonly redeemAcquisitionCodeCommand: RedeemAcquisitionCodeCommand,
		private readonly getSectionGameListingListQuery: GetCatalogSectionGameListingListQuery,
		private readonly getSectionGameListingQuery: GetCatalogSectionGameListingQuery,
	) {}

	@Post(':id/redeem-code')
	@HttpCode(200)
	@UseGuards(SessionAuthGuard)
	@ApiCookieAuth()
	@ApiOperation({ summary: 'Redeem an institution-funded acquisition code' })
	@ApiParam({ format: 'uuid', name: 'id' })
	@ApiOkResponse({ type: RedeemAcquisitionCodeResponseDto })
	async redeemAcquisitionCode(
		@Param('id', ParseUUIDPipe) id: string,
		@AuthSession() session: AuthSessionData,
		@Body() body: RedeemAcquisitionCodeRequestDto,
	): Promise<RedeemAcquisitionCodeResponseDto> {
		const result = await this.redeemAcquisitionCodeCommand.execute(
			RedeemAcquisitionCodeCommandData.create({
				sectionGameListingId: id,
				code: body.code,
				userId: session.user.id,
			}),
		);

		if (result.validationResult) {
			throw new UnprocessableEntityException(result.validationResult);
		}

		return {
			licenseDurationDays: result.sectionGameListing!.licenseDurationDays ?? undefined,
			licenseEndAt: result.sectionGameListing!.licenseEndAt ?? undefined,
			licenseId: result.license!.id!,
		};
	}

	@Post(':id/previous-invite')
	@HttpCode(200)
	@UseGuards(SessionAuthGuard)
	@ApiCookieAuth()
	@ApiOperation({ summary: 'Resolve a valid invitation for a previous classroom listing revision' })
	@ApiOkResponse({ type: GetSectionGameListingResponseDto })
	async getPreviousInvite(
		@Param('id', ParseUUIDPipe) id: string,
		@AuthSession() session: AuthSessionData,
		@Body() body: RedeemAcquisitionCodeRequestDto,
	): Promise<GetSectionGameListingResponseDto> {
		const listingId = await this.redeemAcquisitionCodeCommand.resolvePreviousInvite(
			RedeemAcquisitionCodeCommandData.create({ sectionGameListingId: id, code: body.code, userId: session.user.id }),
		);
		if (!listingId) {
			throw new NotFoundException('Invitation unavailable.');
		}
		const { sectionGameListing, gradingRule } = await this.getSectionGameListingQuery.execute({
			filterBy: { id: listingId }, includePreviousInviteTerms: true,
		});
		if (!sectionGameListing) {
			throw new NotFoundException('Invitation unavailable.');
		}
		return GetSectionGameListingResponseDto.fromEntity(sectionGameListing, gradingRule);
	}

	@Post(':id/acquisition')
	@HttpCode(200)
	@UseGuards(SessionAuthGuard)
	@ApiCookieAuth()
	@ApiOperation({ summary: 'Create a Stripe Checkout session for a section game listing' })
	@ApiParam({ format: 'uuid', name: 'id' })
	@ApiOkResponse({ type: GameCheckoutResponseDto })
	async acquireSectionGameListing(
		@Param('id', ParseUUIDPipe) id: string,
		@AuthSession() session: AuthSessionData,
	): Promise<GameCheckoutResponseDto> {
		const result = await this.createGameCheckoutCommand.createSectionGameListingCheckout(
			CreateSectionGameListingCheckoutCommandData.create({ sectionGameListingId: id, userId: session.user.id }),
		);

		if (result.validationResult) {
			throw new UnprocessableEntityException(result.validationResult);
		}

		return { checkoutSessionId: result.checkoutSessionId!, checkoutUrl: result.checkoutUrl! };
	}

	@Get()
	@ApiOperation({ summary: 'List section game listings' })
	@ApiOkResponse({ type: GetSectionGameListingListResponseDto })
	async getSectionGameListingList(
		@Query() query: GetSectionGameListingListQueryDto,
	): Promise<GetSectionGameListingListResponseDto> {
		const result = await this.getSectionGameListingListQuery.execute({
			filterBy: query.filterBy,
			pagination: query.pagination,
		});
		return GetSectionGameListingListResponseDto.fromQueryResult(result);
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a section game listing by ID' })
	@ApiParam({ format: 'uuid', name: 'id' })
	@ApiOkResponse({ type: GetSectionGameListingResponseDto })
	@ApiNotFoundResponse({ description: 'Section game listing not found' })
	async getSectionGameListingById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetSectionGameListingResponseDto> {
		const result = await this.getSectionGameListingQuery.execute({ filterBy: { id } });
		if (!result.sectionGameListing) {
			throw new NotFoundException('Section game listing not found');
		}

		return GetSectionGameListingResponseDto.fromEntity(result.sectionGameListing, result.gradingRule);
	}

}