import {
	Body,
	Controller,
	Get,
	Header,
	HttpCode,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	UseGuards,
} from '@nestjs/common';
import {
	ApiBadRequestResponse,
	ApiConflictResponse,
	ApiCookieAuth,
	ApiCreatedResponse,
	ApiForbiddenResponse,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiTags,
} from '@nestjs/swagger';
import {
	ArrayMaxSize,
	ArrayNotEmpty,
	ArrayUnique,
	IsArray,
	IsISO8601,
	IsUUID
} from 'class-validator';

import { GetListRequestQueryParamsDto } from '../../../lib/http/request-query.dto';
import { CreateAdminCourseCommand } from '../../core/feature/admin/command/create.admin.course.command';
import { CreateAdminInstitutionCommand } from '../../core/feature/admin/command/create.admin.institution.command';
import { CreateAdminInstructorCommand } from '../../core/feature/admin/command/create.admin.instructor.command';
import { CreateAdminSectionCommand } from '../../core/feature/admin/command/create.admin.section.command';
import { CreateAdminSectionGameListingCommand } from '../../core/feature/admin/command/create.admin.section.game.listing.command';
import { ExtendAdminSectionGameLicensesCommand } from '../../core/feature/admin/command/extend.admin.section.game.licenses.command';
import { UpdateAdminCourseCommand } from '../../core/feature/admin/command/update.admin.course.command';
import { UpdateAdminInstitutionCommand } from '../../core/feature/admin/command/update.admin.institution.command';
import { UpdateAdminInstructorCommand } from '../../core/feature/admin/command/update.admin.instructor.command';
import { UpdateAdminSectionCommand } from '../../core/feature/admin/command/update.admin.section.command';
import { UpdateAdminSectionGameListingCommand } from '../../core/feature/admin/command/update.admin.section.game.listing.command';
import { GetAdminInstructorListQuery, GetAdminInstructorQuery } from '../../core/feature/admin/query/get.admin.instructor.query';
import { GetAdminSectionGameListingListQuery, GetAdminSectionGameListingQuery } from '../../core/feature/admin/query/get.admin.section.game.listing.query';
import { GetAdminSectionListQuery } from '../../core/feature/admin/query/get.admin.section.list.query';
import { GetCatalogCourseListQuery, GetCatalogCourseQuery } from '../../core/feature/catalog/query/get.catalog.course.query';
import { GetCatalogInstitutionListQuery, GetCatalogInstitutionQuery } from '../../core/feature/catalog/query/get.catalog.institution.query';
import { GetCatalogSectionQuery } from '../../core/feature/catalog/query/get.catalog.section.query';
import { SessionAuthGuard } from '../auth/session.auth.guard';
import { GetCourseListResponseDto, GetCourseResponseDto } from '../catalog/course.dto';
import { GetInstitutionListResponseDto, GetInstitutionResponseDto } from '../catalog/institution.dto';
import { GetSectionResponseDto } from '../catalog/section.dto';
import { AdminAuthGuard } from './admin.auth.guard';
import { CreateAdminCourseRequestDto, UpdateAdminCourseRequestDto } from './admin.course.mutation.dto';
import {
	GetAdminCourseListQueryDto,
	GetAdminInstitutionListQueryDto,
	GetAdminSectionListQueryDto,
} from './admin.education.sort.dto';
import { CreateAdminInstitutionRequestDto, UpdateAdminInstitutionRequestDto } from './admin.institution.mutation.dto';
import {
	GetAdminInstructorListQueryDto,
	GetAdminInstructorListResponseDto,
	GetAdminInstructorResponseDto,
} from './admin.instructor.dto';
import { CreateAdminInstructorRequestDto, UpdateAdminInstructorRequestDto } from './admin.instructor.mutation.dto';
import { GetAdminSectionListResponseDto } from './admin.section.dto';
import { CreateAdminSectionRequestDto, UpdateAdminSectionRequestDto } from './admin.section.mutation.dto';
import {
	AdminSectionGameListingUserResponseDto,
	AdminSectionRosterResponseDto,
	GetAdminSectionGameListingDetailResponseDto,
	GetAdminSectionGameListingListQueryDto,
	GetAdminSectionGameListingListResponseDto,
	GetAdminSectionGameListingResponseDto,
} from './admin.section-game-listing.dto';
import { CreateAdminSectionGameListingRequestDto, UpdateAdminSectionGameListingRequestDto } from './admin.section-game-listing.mutation.dto';

class ExtendSectionGameLicensesRequestDto {

	@IsArray()
	@ArrayNotEmpty()
	@ArrayMaxSize(100)
	@ArrayUnique()
	@IsUUID('all', { each: true })
	licenseIds!: string[];

	@IsISO8601({ strict: true })
	endAt!: string;

}

@ApiTags('Admin')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'An administrator account is required' })
@UseGuards(SessionAuthGuard, AdminAuthGuard)
@Controller('api/v1/admin')
export class AdminEducationController {

	constructor(
		private readonly extendSectionGameLicensesCommand: ExtendAdminSectionGameLicensesCommand,
		private readonly createAdminSectionCommand: CreateAdminSectionCommand,
		private readonly createAdminSectionGameListingCommand: CreateAdminSectionGameListingCommand,
		private readonly createAdminCourseCommand: CreateAdminCourseCommand,
		private readonly createAdminInstitutionCommand: CreateAdminInstitutionCommand,
		private readonly createAdminInstructorCommand: CreateAdminInstructorCommand,
		private readonly getAdminSectionGameListingListQuery: GetAdminSectionGameListingListQuery,
		private readonly getAdminSectionGameListingQuery: GetAdminSectionGameListingQuery,
		private readonly getAdminSectionListQuery: GetAdminSectionListQuery,
		private readonly getAdminInstructorListQuery: GetAdminInstructorListQuery,
		private readonly getAdminInstructorQuery: GetAdminInstructorQuery,
		private readonly getCatalogSectionQuery: GetCatalogSectionQuery,
		private readonly getCatalogCourseListQuery: GetCatalogCourseListQuery,
		private readonly getCatalogCourseQuery: GetCatalogCourseQuery,
		private readonly getCatalogInstitutionListQuery: GetCatalogInstitutionListQuery,
		private readonly getCatalogInstitutionQuery: GetCatalogInstitutionQuery,
		private readonly updateAdminInstitutionCommand: UpdateAdminInstitutionCommand,
		private readonly updateAdminCourseCommand: UpdateAdminCourseCommand,
		private readonly updateAdminSectionCommand: UpdateAdminSectionCommand,
		private readonly updateAdminSectionGameListingCommand: UpdateAdminSectionGameListingCommand,
		private readonly updateAdminInstructorCommand: UpdateAdminInstructorCommand,
	) {}

	@Get('institutions')
	@ApiOperation({ operationId: 'admin_getInstitutionList', summary: 'List institutions for portal administration' })
	@ApiOkResponse({ type: GetInstitutionListResponseDto })
	async getInstitutionList(
		@Query() query: GetAdminInstitutionListQueryDto,
	): Promise<GetInstitutionListResponseDto> {
		const result = await this.getCatalogInstitutionListQuery.execute({
			filterBy: query.filterBy,
			orderBy: query.orderBy,
			pagination: query.pagination,
		});

		return GetInstitutionListResponseDto.fromQueryResult(result);
	}

	@Get('institutions/:id')
	@ApiOperation({ operationId: 'admin_getInstitutionById', summary: 'Get an institution for portal administration' })
	@ApiOkResponse({ type: GetInstitutionResponseDto })
	@ApiNotFoundResponse({ description: 'Institution not found' })
	async getInstitutionById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetInstitutionResponseDto> {
		const result = await this.getCatalogInstitutionQuery.execute({ filterBy: { id } });
		if (!result.institution) {
			throw new NotFoundException('Institution not found');
		}

		return GetInstitutionResponseDto.fromEntity(result.institution);
	}

	@Post('institutions')
	@ApiOperation({ operationId: 'admin_createInstitution', summary: 'Create an institution for portal administration' })
	@ApiCreatedResponse({ type: GetInstitutionResponseDto })
	@ApiConflictResponse({ description: 'An institution with this slug already exists' })
	async createInstitution(
		@Body() body: CreateAdminInstitutionRequestDto,
	): Promise<GetInstitutionResponseDto> {
		const institution = await this.createAdminInstitutionCommand.execute(body);
		return GetInstitutionResponseDto.fromEntity(institution);
	}

	@Patch('institutions/:id')
	@ApiOperation({ operationId: 'admin_updateInstitution', summary: 'Update institution details or status for portal administration' })
	@ApiOkResponse({ type: GetInstitutionResponseDto })
	@ApiConflictResponse({ description: 'The slug is in use or active dependent records prevent deactivation' })
	@ApiNotFoundResponse({ description: 'Institution not found' })
	async updateInstitution(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminInstitutionRequestDto,
	): Promise<GetInstitutionResponseDto> {
		const institution = await this.updateAdminInstitutionCommand.execute(id, body);
		return GetInstitutionResponseDto.fromEntity(institution);
	}

	@Get('sections')
	@ApiOperation({ operationId: 'admin_getSectionList', summary: 'List sections for portal administration' })
	@ApiOkResponse({ type: GetAdminSectionListResponseDto })
	async getSectionList(
		@Query() query: GetAdminSectionListQueryDto,
	): Promise<GetAdminSectionListResponseDto> {
		const result = await this.getAdminSectionListQuery.execute({
			filterBy: query.filterBy,
			orderBy: query.orderBy,
			pagination: query.pagination,
		});

		return GetAdminSectionListResponseDto.fromQueryResult(result);
	}

	@Get('sections/:id/roster')
	@ApiOkResponse({ type: AdminSectionRosterResponseDto })
	async getSectionRoster(@Param('id', ParseUUIDPipe) id: string): Promise<AdminSectionRosterResponseDto> {
		const users = await this.getAdminSectionGameListingQuery.getSectionUserList(id);
		return { userList: users.map(AdminSectionGameListingUserResponseDto.fromUser) };
	}

	@Get('sections/:id')
	@ApiOperation({ operationId: 'admin_getSectionById', summary: 'Get a section for portal administration' })
	@ApiOkResponse({ type: GetSectionResponseDto })
	@ApiNotFoundResponse({ description: 'Section not found' })
	async getSectionById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetSectionResponseDto> {
		const result = await this.getCatalogSectionQuery.execute({ filterBy: { id } });
		if (!result.section) {
			throw new NotFoundException('Section not found');
		}

		return GetSectionResponseDto.fromEntity(result.section);
	}

	@Post('sections')
	@ApiOperation({ operationId: 'admin_createSection', summary: 'Create a section for portal administration' })
	@ApiCreatedResponse({ type: GetSectionResponseDto })
	@ApiConflictResponse({ description: 'The section slug or institution code is already in use, or selected associations are incompatible' })
	async createSection(
		@Body() body: CreateAdminSectionRequestDto,
	): Promise<GetSectionResponseDto> {
		const section = await this.createAdminSectionCommand.execute(body);
		return GetSectionResponseDto.fromEntity(section);
	}

	@Patch('sections/:id')
	@ApiOperation({ operationId: 'admin_updateSection', summary: 'Update section details, associations, or status for portal administration' })
	@ApiOkResponse({ type: GetSectionResponseDto })
	@ApiConflictResponse({ description: 'The section slug or institution code is already in use, or selected associations are incompatible' })
	@ApiNotFoundResponse({ description: 'Section or selected association not found' })
	async updateSection(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminSectionRequestDto,
	): Promise<GetSectionResponseDto> {
		const section = await this.updateAdminSectionCommand.execute(id, body);
		return GetSectionResponseDto.fromEntity(section);
	}

	@Post('section-game-listings')
	@ApiOperation({ operationId: 'admin_createSectionGameListing', summary: 'Create a section game listing for a section and game version' })
	@ApiCreatedResponse({ type: GetAdminSectionGameListingResponseDto })
	@ApiBadRequestResponse({ description: 'Listing end date must be after its start date' })
	@ApiNotFoundResponse({ description: 'Section or game version not found' })
	async createSectionGameListing(
		@Body() body: CreateAdminSectionGameListingRequestDto,
	): Promise<GetAdminSectionGameListingResponseDto> {
		const sectionGameListing = await this.createAdminSectionGameListingCommand.execute({
			sectionId: body.sectionId,
			courseId: body.courseId,
			customizationId: body.customizationId,
			designatedPayor: body.designatedPayor,
			endAt: new Date(body.endAt),
			gameVersionId: body.gameVersionId,
			includedLicenseQuantity: body.includedLicenseQuantity,
			includedLicensePrice: body.includedLicensePrice,
			additionalLicensePrice: body.additionalLicensePrice,
			licenseDurationDays: body.licenseDurationDays,
			licenseEndAt: body.licenseEndAt ? new Date(body.licenseEndAt) : undefined,
			price: body.price,
			publishedAt: body.publishedAt ? new Date(body.publishedAt) : undefined,
			startAt: new Date(body.startAt),
		});
		const result = await this.getAdminSectionGameListingQuery.execute({ filterBy: { id: sectionGameListing.id } });
		if (!result.sectionGameListing) {
			throw new NotFoundException('Section game listing not found.');
		}
		return GetAdminSectionGameListingResponseDto.fromEntity(result.sectionGameListing);
	}

	@Get('section-game-listings')
	@ApiOperation({ operationId: 'admin_getSectionGameListingList', summary: 'List section game listings for portal administration' })
	@ApiOkResponse({ type: GetAdminSectionGameListingListResponseDto })
	async getSectionGameListingList(
		@Query() query: GetAdminSectionGameListingListQueryDto,
	): Promise<GetAdminSectionGameListingListResponseDto> {
		const result = await this.getAdminSectionGameListingListQuery.execute({
			filterBy: query.adminFilterBy,
			pagination: query.pagination,
			sort: query.sort,
		});
		return GetAdminSectionGameListingListResponseDto.fromQueryResult(result);
	}

	@Get('section-game-listings/:id')
	@Header('Cache-Control', 'no-store')
	@ApiOperation({ operationId: 'admin_getSectionGameListingById', summary: 'Get a section game listing for portal administration' })
	@ApiOkResponse({ type: GetAdminSectionGameListingDetailResponseDto })
	@ApiNotFoundResponse({ description: 'Section game listing not found' })
	async getSectionGameListingById(
		@Param('id', ParseUUIDPipe) id: string,
		@Query('includeRelated') includeRelated?: string,
	): Promise<GetAdminSectionGameListingDetailResponseDto> {
		const result = await this.getAdminSectionGameListingQuery.execute({ filterBy: { id } });
		if (!result.sectionGameListing) {
			throw new NotFoundException('Section game listing not found');
		}

		if (includeRelated === '0') {
			return { ...GetAdminSectionGameListingResponseDto.fromEntity(result.sectionGameListing), userList: [], acquisitionCodeList: [] };
		}
		const [userList, acquisitionCodeList] = await Promise.all([
			this.getAdminSectionGameListingQuery.getUserList(id),
			this.getAdminSectionGameListingQuery.getAcquisitionCodes(id),
		]);
		return { ...GetAdminSectionGameListingResponseDto.fromEntity(result.sectionGameListing), userList, acquisitionCodeList };
	}

	@Get('section-game-listings/:id/licenses')
	async getSectionGameLicensePage(@Param('id', ParseUUIDPipe) id: string, @Query() query: GetListRequestQueryParamsDto) {
		const { userList, totalItemCount } = await this.getAdminSectionGameListingQuery.getLicensePage(id, query.q ?? '', query.pagination.offset, query.pagination.limit);
		return { items: userList, totalItemCount };
	}

	@Get('section-game-listings/:id/codes')
	@Header('Cache-Control', 'no-store')
	async getSectionGameCodePage(@Param('id', ParseUUIDPipe) id: string, @Query() query: GetListRequestQueryParamsDto) {
		const { acquisitionCodeList, totalItemCount } = await this.getAdminSectionGameListingQuery.getAcquisitionCodePage(id, query.q ?? '', query.pagination.offset ?? 0, query.pagination.limit ?? 50);
		return { items: acquisitionCodeList, totalItemCount };
	}

	@Patch('section-game-listings/:id/licenses')
	@HttpCode(204)
	async extendSectionGameLicenses(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: ExtendSectionGameLicensesRequestDto,
	): Promise<void> {
		await this.extendSectionGameLicensesCommand.execute(id, body.licenseIds, new Date(body.endAt));
	}

	@Patch('section-game-listings/:id')
	@ApiOperation({ operationId: 'admin_updateSectionGameListing', summary: 'Update a section game listing, including published listings' })
	@ApiOkResponse({ type: GetAdminSectionGameListingResponseDto })
	@ApiConflictResponse({ description: 'The listing changed since it was opened or its availability window overlaps another listing' })
	@ApiNotFoundResponse({ description: 'Section game listing or selected association not found' })
	async updateSectionGameListing(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminSectionGameListingRequestDto,
	): Promise<GetAdminSectionGameListingResponseDto> {
		const { endAt, licenseEndAt, price, publishedAt, startAt, ...fields } = body;
		await this.updateAdminSectionGameListingCommand.execute(id, {
			...fields,
			...(endAt === undefined ? {} : { endAt: new Date(endAt) }),
			...(price === undefined ? {} : { price }),
			...(licenseEndAt === undefined ? {} : { licenseEndAt: licenseEndAt === null ? null : new Date(licenseEndAt) }),
			...(publishedAt === undefined ? {} : { publishedAt: publishedAt === null ? null : new Date(publishedAt) }),
			...(startAt === undefined ? {} : { startAt: new Date(startAt) }),
		});
		const result = await this.getAdminSectionGameListingQuery.execute({ filterBy: { id } });
		if (!result.sectionGameListing) {
			throw new NotFoundException('Section game listing not found.');
		}
		return GetAdminSectionGameListingResponseDto.fromEntity(result.sectionGameListing);
	}

	@Get('instructors')
	@ApiOperation({ operationId: 'admin_getInstructorList', summary: 'List instructors for portal administration' })
	@ApiOkResponse({ type: GetAdminInstructorListResponseDto })
	async getInstructorList(
		@Query() query: GetAdminInstructorListQueryDto,
	): Promise<GetAdminInstructorListResponseDto> {
		const result = await this.getAdminInstructorListQuery.execute({
			filterBy: query.adminFilterBy,
			sort: query.sort,
			pagination: query.pagination,
		});
		return GetAdminInstructorListResponseDto.fromQueryResult(result);
	}

	@Get('instructors/:id')
	@ApiOperation({ operationId: 'admin_getInstructorById', summary: 'Get an instructor and learning-space memberships' })
	@ApiOkResponse({ type: GetAdminInstructorResponseDto })
	@ApiNotFoundResponse({ description: 'Instructor not found' })
	async getInstructorById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetAdminInstructorResponseDto> {
		const result = await this.getAdminInstructorQuery.execute({ filterBy: { id } });
		if (!result.instructor) {
			throw new NotFoundException('Instructor not found');
		}

		return GetAdminInstructorResponseDto.fromQueryResult({
			sectionList: result.sectionList,
			instructor: result.instructor,
			instructorUser: result.instructorUser,
			institutionList: result.institutionList,
		});
	}

	@Post('instructors')
	@ApiOperation({ operationId: 'admin_createInstructor', summary: 'Create an instructor for portal administration' })
	@ApiCreatedResponse({ type: GetAdminInstructorResponseDto })
	@ApiConflictResponse({ description: 'An instructor with this slug already exists' })
	async createInstructor(
		@Body() body: CreateAdminInstructorRequestDto,
	): Promise<GetAdminInstructorResponseDto> {
		const instructor = await this.createAdminInstructorCommand.execute(body);
		const result = await this.getAdminInstructorQuery.execute({ filterBy: { id: instructor.id } });
		return GetAdminInstructorResponseDto.fromQueryResult({ ...result, instructor });
	}

	@Patch('instructors/:id')
	@ApiOperation({ operationId: 'admin_updateInstructor', summary: 'Update an instructor profile or memberships for portal administration' })
	@ApiOkResponse({ type: GetAdminInstructorResponseDto })
	@ApiConflictResponse({ description: 'An instructor with this slug already exists' })
	@ApiNotFoundResponse({ description: 'Instructor or selected membership not found' })
	async updateInstructor(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminInstructorRequestDto,
	): Promise<GetAdminInstructorResponseDto> {
		const instructor = await this.updateAdminInstructorCommand.execute(id, body);
		const result = await this.getAdminInstructorQuery.execute({ filterBy: { id } });
		return GetAdminInstructorResponseDto.fromQueryResult({ ...result, instructor });
	}

	@Get('courses')
	@ApiOperation({ operationId: 'admin_getCourseList', summary: 'List courses for portal administration' })
	@ApiOkResponse({ type: GetCourseListResponseDto })
	async getCourseList(
		@Query() query: GetAdminCourseListQueryDto,
	): Promise<GetCourseListResponseDto> {
		const result = await this.getCatalogCourseListQuery.execute({
			filterBy: query.filterBy,
			orderBy: query.orderBy,
			pagination: query.pagination,
		});

		return GetCourseListResponseDto.fromQueryResult(result);
	}

	@Get('courses/:id')
	@ApiOperation({ operationId: 'admin_getCourseById', summary: 'Get a course for portal administration' })
	@ApiOkResponse({ type: GetCourseResponseDto })
	@ApiNotFoundResponse({ description: 'Course not found' })
	async getCourseById(
		@Param('id', ParseUUIDPipe) id: string,
	): Promise<GetCourseResponseDto> {
		const result = await this.getCatalogCourseQuery.execute({ filterBy: { id } });
		if (!result.course) {
			throw new NotFoundException('Course not found');
		}

		return GetCourseResponseDto.fromEntity(result.course);
	}

	@Post('courses')
	@ApiOperation({ operationId: 'admin_createCourse', summary: 'Create a course for portal administration' })
	@ApiCreatedResponse({ type: GetCourseResponseDto })
	@ApiConflictResponse({ description: 'The course slug or institution code is already in use, or the institution is inactive' })
	async createCourse(
		@Body() body: CreateAdminCourseRequestDto,
	): Promise<GetCourseResponseDto> {
		const course = await this.createAdminCourseCommand.execute(body);
		return GetCourseResponseDto.fromEntity(course);
	}

	@Patch('courses/:id')
	@ApiOperation({ operationId: 'admin_updateCourse', summary: 'Update course details or status for portal administration' })
	@ApiOkResponse({ type: GetCourseResponseDto })
	@ApiConflictResponse({ description: 'The course slug or institution code is already in use, or the institution is inactive' })
	@ApiNotFoundResponse({ description: 'Course or institution not found' })
	async updateCourse(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() body: UpdateAdminCourseRequestDto,
	): Promise<GetCourseResponseDto> {
		const course = await this.updateAdminCourseCommand.execute(id, body);
		return GetCourseResponseDto.fromEntity(course);
	}

}
