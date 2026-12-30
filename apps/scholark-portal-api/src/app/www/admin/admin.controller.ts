import {
	Controller,
	Get,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiCookieAuth,
	ApiForbiddenResponse,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
} from '@nestjs/swagger';

import { GetAdminUserListQuery } from '../../core/feature/admin/query/get.admin.user.list.query';
import { GetUserQuery, GetUserQueryData } from '../../core/feature/user/query/get.user.query';
import { AuthSession } from '../../core/infrastructure/auth/auth.decorator';
import type { AuthSessionData } from '../../core/infrastructure/auth/model/auth.session.model';
import { UserResponseDto } from '../auth/auth.dto';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { AdminAuthGuard } from './admin.auth.guard';
import {
	AdminUserListItemResponseDto,
	GetAdminUserListQueryDto,
	GetAdminUserListResponseDto
} from './admin.user.dto';

@ApiTags('Admin')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'An administrator account is required' })
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin')
export class AdminController {

	constructor(
		private readonly getAdminUserListQuery: GetAdminUserListQuery,
		private readonly getUserQuery: GetUserQuery,
	) {}

	@Get('session')
	@ApiOperation({ summary: 'Get the current administrator account' })
	@ApiOkResponse({ type: UserResponseDto })
	async getSession(@AuthSession() session: AuthSessionData): Promise<UserResponseDto> {
		const result = await this.getUserQuery.execute(
			GetUserQueryData.create({ filterBy: { id: session.user.id } }),
		);
		if (!result.user) {
			throw new NotFoundException();
		}

		return UserResponseDto.fromEntity(result.user);
	}

	@Get('users')
	@ApiOperation({ summary: 'List user accounts for portal administration' })
	@ApiOkResponse({ type: GetAdminUserListResponseDto })
	async getUserList(
		@Query() query: GetAdminUserListQueryDto,
	): Promise<GetAdminUserListResponseDto> {
		const result = await this.getAdminUserListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminUserListResponseDto.fromQueryResult(result);
	}

	@Get('users/:id')
	@ApiOkResponse({ type: AdminUserListItemResponseDto })
	async getUser(@Param('id', ParseUUIDPipe) id: string): Promise<AdminUserListItemResponseDto> {
		const result = await this.getAdminUserListQuery.executeOne(id);
		if (!result) throw new NotFoundException('User not found.');
		return AdminUserListItemResponseDto.fromEntity(result.user, result.isAdmin);
	}

}
