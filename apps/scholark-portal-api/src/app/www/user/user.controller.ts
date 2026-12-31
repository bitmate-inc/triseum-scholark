import {
	Body,
	ConflictException,
	Controller,
	ForbiddenException,
	Get,
	Header,
	HttpCode,
	HttpStatus,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	UnprocessableEntityException,
	UseGuards,
} from '@nestjs/common';
import {
	ApiConflictResponse,
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiTags,
} from '@nestjs/swagger';

import { ChangePasswordCommand, ChangePasswordCommandData } from '../../core/feature/account/command/auth/change.password.command';
import { RevalidateGamePaymentAttemptCommand } from '../../core/feature/acquisition/command/revalidate.game.payment.attempt.command';
import { GetUserCheckoutStatusQuery } from '../../core/feature/acquisition/query/get.user.checkout.status.query';
import { GetUserPaymentAttemptListQuery } from '../../core/feature/acquisition/query/get.user.payment.attempt.list.query';
import { GetUserLibraryQuery } from '../../core/feature/catalog/query/get.user.library.query';
import { CreateGameLaunchTicketCommand, CreateGameLaunchTicketCommandData } from '../../core/feature/game/command/create.game.launch.ticket.command';
import { UpdateUserCommand, UpdateUserCommandData } from '../../core/feature/user/command/update.user.command';
import { User } from '../../core/feature/user/model/user.entity';
import { GetUserQuery, GetUserQueryData } from '../../core/feature/user/query/get.user.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { MessageResponseDto, UserResponseDto } from '../auth/auth.dto';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import {
	ChangePasswordRequestDto,
	GameCheckoutStatusResponseDto,
	GameLaunchResponseDto,
	UpdateProfileRequestDto,
	UserPaymentAttemptListQueryDto,
	UserPaymentAttemptListResponseDto,
	UserPaymentAttemptResponseDto,
} from './user.dto';
import { UserLibraryQueryDto, UserLibraryResponseDto } from './user.library.dto';

@ApiTags('Current User')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard)
@Controller('api/v1/user/me')
export class UserController {

	constructor(
		private readonly changePasswordCommand: ChangePasswordCommand,
		private readonly getUserQuery: GetUserQuery,
		private readonly getUserLibraryQuery: GetUserLibraryQuery,
		private readonly getUserCheckoutStatusQuery: GetUserCheckoutStatusQuery,
		private readonly getUserPaymentAttemptListQuery: GetUserPaymentAttemptListQuery,
		private readonly revalidateGamePaymentAttemptCommand: RevalidateGamePaymentAttemptCommand,
		private readonly createGameLaunchTicketCommand: CreateGameLaunchTicketCommand,
		private readonly updateUserCommand: UpdateUserCommand,
	) {
	}

	@Get('library')
	@ApiOkResponse({ type: UserLibraryResponseDto })
	async getLibrary(
		@AuthSession() session: AuthSessionData,
		@Query() query: UserLibraryQueryDto,
	): Promise<UserLibraryResponseDto> {
		const { itemList, ...metadata } = await this.getUserLibraryQuery.getList(
			session.user.id, query.scope === 'section', query.view === 'summary', query.page, query.institutionId,
		);
		return { ...UserLibraryResponseDto.fromQueryResult(itemList, query.view === 'summary'), ...metadata };
	}

	@Get('library/:licenseId')
	@Header('Cache-Control', 'no-store')
	@ApiOkResponse({ type: UserLibraryResponseDto })
	async getLibraryItem(
		@AuthSession() session: AuthSessionData,
		@Param('licenseId', ParseUUIDPipe) licenseId: string,
	): Promise<UserLibraryResponseDto> {
		const items = await this.getUserLibraryQuery.execute(session.user.id, true, licenseId);
		if (!items.length) throw new NotFoundException();
		return UserLibraryResponseDto.fromQueryResult(items);
	}

	@Post('library/:licenseId/launch')
	@HttpCode(HttpStatus.CREATED)
	@Header('Cache-Control', 'no-store')
	@ApiCreatedResponse({ type: GameLaunchResponseDto })
	@ApiConflictResponse({
		description: 'The current agreement requires acceptance before launch.',
		schema: {
			type: 'object',
			required: ['code', 'agreement'],
			properties: {
				code: { type: 'string', enum: ['agreement_required'] },
				agreement: {
					type: 'object',
					required: ['id', 'title', 'version', 'documentUrl'],
					properties: {
						id: { type: 'string', format: 'uuid' },
						title: { type: 'string' },
						version: { type: 'string' },
						documentUrl: { type: 'string', format: 'uri' },
					},
				},
			},
		},
	})
	async launchGame(
		@AuthSession() session: AuthSessionData,
		@Param('licenseId', ParseUUIDPipe) licenseId: string,
	): Promise<GameLaunchResponseDto> {
		const result = await this.createGameLaunchTicketCommand.execute(
			CreateGameLaunchTicketCommandData.create({ licenseId, userId: session.user.id }),
		);

		if (result.requiredAgreement) {
			throw new ConflictException({ code: 'agreement_required', agreement: result.requiredAgreement });
		}
		if (result.validationResult) {
			throw new UnprocessableEntityException(result.validationResult);
		}

		return {
			gameVersionId: result.license!.gameVersion.id!,
			launchUrl: result.launchUrl!,
			launchMode: result.launchMode!,
			launchTicket: result.launchTicket,
			licenseId: result.license!.id!,
			validForSeconds: result.validForSeconds,
		};
	}

	@Get()
	@ApiOkResponse({ type: UserResponseDto })
	async getOwnUser(@AuthSession() session: AuthSessionData): Promise<UserResponseDto> {
		const queryResult = await this.getUserQuery.execute(
			GetUserQueryData.create({ filterBy: { id: session.user.id } }),
		);

		if (!queryResult.user) {
			throw new NotFoundException();
		}

		return this.getUserResponse(queryResult.user);
	}

	@Get('checkout-status')
	@ApiOkResponse({ type: GameCheckoutStatusResponseDto })
	async getCheckoutStatus(
		@AuthSession() session: AuthSessionData,
		@Query('checkoutSessionId') checkoutSessionId: string,
	): Promise<GameCheckoutStatusResponseDto> {
		const result = await this.getUserCheckoutStatusQuery.execute(checkoutSessionId, session.user.id);
		if (!result) {
			throw new NotFoundException('Checkout session not found');
		}
		return result;
	}

	@Get('payment-attempts')
	@ApiOkResponse({ type: UserPaymentAttemptListResponseDto })
	async getPaymentAttempts(
		@AuthSession() session: AuthSessionData,
		@Query() query: UserPaymentAttemptListQueryDto,
	): Promise<UserPaymentAttemptListResponseDto> {
		const { attemptList, totalItemCount, selectedAttempt } = await this.getUserPaymentAttemptListQuery.execute(
			session.user.id, query.scope === 'section', query.page, query.attemptId,
		);
		return {
			itemList: attemptList.map(UserPaymentAttemptResponseDto.fromEntity),
			totalItemCount,
			selectedAttempt: selectedAttempt && UserPaymentAttemptResponseDto.fromEntity(selectedAttempt),
		};
	}

	@Post('payment-attempts/:id/revalidate')
	@HttpCode(HttpStatus.OK)
	@ApiOkResponse({ type: GameCheckoutStatusResponseDto })
	async revalidatePaymentAttempt(
		@AuthSession() session: AuthSessionData,
		@Param('id', ParseUUIDPipe) attemptId: string,
	): Promise<GameCheckoutStatusResponseDto> {
		const result = await this.revalidateGamePaymentAttemptCommand.execute(attemptId, session.user.id);
		if (!result) {
			throw new NotFoundException('Payment attempt not found');
		}
		return result;
	}

	@Patch()
	@ApiOkResponse({ type: UserResponseDto })
	async updateProfile(
		@AuthSession() session: AuthSessionData,
		@Body() body: UpdateProfileRequestDto,
	): Promise<UserResponseDto> {
		const commandResult = await this.updateUserCommand.execute(
			session.user.id,
			UpdateUserCommandData.create(body),
		);

		if (!!commandResult.isNotFound) {
			throw new NotFoundException();
		}
		if (!!commandResult.validationResult) {
			throw new UnprocessableEntityException(commandResult.validationResult);
		}

		return this.getUserResponse(commandResult.user!);
	}

	@Put('password')
	@ApiOkResponse({ type: MessageResponseDto })
	async changePassword(
		@AuthSession() session: AuthSessionData,
		@Body() body: ChangePasswordRequestDto,
	): Promise<MessageResponseDto> {
		const commandResult = await this.changePasswordCommand.execute(
			session.user.id,
			ChangePasswordCommandData.create({
				currentPassword: body.currentPassword,
				plainPassword: body.password,
			}),
		);

		if (!!commandResult.isNotFound) {
			throw new ForbiddenException();
		}
		if (!!commandResult.validationResult) {
			throw new UnprocessableEntityException(commandResult.validationResult);
		}

		return { message: 'Password updated' };
	}

	private async getUserResponse(user: User): Promise<UserResponseDto> {
		return UserResponseDto.fromEntity(user);
	}

}
