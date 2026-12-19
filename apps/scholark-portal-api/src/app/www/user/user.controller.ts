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
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiOkResponse,
	ApiQuery,
	ApiTags,
} from '@nestjs/swagger';

import { ChangePasswordCommand, ChangePasswordCommandData } from '../../core/feature/account/command/auth/change.password.command';
import { GetUserLibraryQuery } from '../../core/feature/catalog/query/get.user.library.query';
import { CreateGameLaunchTicketCommand, CreateGameLaunchTicketCommandData } from '../../core/feature/game/command/create.game.launch.ticket.command';
import { RevalidateGamePaymentAttemptCommand } from '../../core/feature/game/command/revalidate.game.payment.attempt.command';
import { GamePaymentAttemptRepository } from '../../core/feature/game/repository/game.payment.attempt.repository';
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
	UserPaymentAttemptListResponseDto,
	UserPaymentAttemptResponseDto,
} from './user.dto';
import { UserLibraryResponseDto } from './user.library.dto';

@ApiTags('Current User')
@ApiCookieAuth()
@UseGuards(SessionAuthGuard)
@Controller('api/v1/user/me')
export class UserController {

	constructor(
		private readonly changePasswordCommand: ChangePasswordCommand,
		private readonly getUserQuery: GetUserQuery,
		private readonly getUserLibraryQuery: GetUserLibraryQuery,
		private readonly gamePaymentAttemptRepository: GamePaymentAttemptRepository,
		private readonly revalidateGamePaymentAttemptCommand: RevalidateGamePaymentAttemptCommand,
		private readonly createGameLaunchTicketCommand: CreateGameLaunchTicketCommand,
		private readonly updateUserCommand: UpdateUserCommand,
	) {
	}

	@Get('library')
	@ApiQuery({ name: 'scope', enum: ['section'], required: false })
	@ApiQuery({ name: 'view', enum: ['summary'], required: false })
	@ApiOkResponse({ type: UserLibraryResponseDto })
	async getLibrary(
		@AuthSession() session: AuthSessionData,
		@Query('scope') scope?: string,
		@Query('view') view?: string,
	): Promise<UserLibraryResponseDto> {
		return UserLibraryResponseDto.fromQueryResult(
			await this.getUserLibraryQuery.execute(session.user.id, scope === 'section'),
			view === 'summary',
		);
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
		const attempt = await this.gamePaymentAttemptRepository.findByCheckoutSessionIdAndUser(checkoutSessionId, session.user.id);
		if (!attempt) {
			throw new NotFoundException('Checkout session not found');
		}
		return { status: attempt.status };
	}

	@Get('payment-attempts')
	@ApiQuery({ name: 'scope', enum: ['section'], required: false })
	@ApiOkResponse({ type: UserPaymentAttemptListResponseDto })
	async getPaymentAttempts(
		@AuthSession() session: AuthSessionData,
		@Query('scope') scope?: string,
	): Promise<UserPaymentAttemptListResponseDto> {
		const attemptList = await this.gamePaymentAttemptRepository.findAllByUserId(session.user.id, scope === 'section');
		return { itemList: attemptList.map(UserPaymentAttemptResponseDto.fromEntity) };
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