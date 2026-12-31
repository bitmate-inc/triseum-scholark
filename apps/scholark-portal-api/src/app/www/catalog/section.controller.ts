import {
	Controller,
	Get,
	NotFoundException,
	Param,
	ParseUUIDPipe,
	Query,
} from '@nestjs/common';
import {
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiTags,
} from '@nestjs/swagger';

import {
	GetCatalogSectionFinderListQuery,
	GetCatalogSectionListQuery,
	GetCatalogSectionQuery,
} from '../../core/feature/catalog/query/get.catalog.section.query';
import {
	GetSectionFinderListQueryDto,
	GetSectionFinderListResponseDto,
	GetSectionListQueryDto,
	GetSectionListResponseDto,
	GetSectionResponseDto,
} from './section.dto';

@ApiTags('Catalog Sections')
@Controller('api/v1/catalog/section')
export class SectionController {

	constructor(
		private readonly getSectionListQuery: GetCatalogSectionListQuery,
		private readonly getSectionFinderListQuery: GetCatalogSectionFinderListQuery,
		private readonly getSectionQuery: GetCatalogSectionQuery,
	) {}

	@Get('finder')
	@ApiOperation({ summary: 'Search sections for the section finder' })
	@ApiOkResponse({ type: GetSectionFinderListResponseDto })
	async findSections(
		@Query() query: GetSectionFinderListQueryDto,
	): Promise<GetSectionFinderListResponseDto> {
		const result = await this.getSectionFinderListQuery.execute(
			query.q,
			query.limit ?? 20,
			query.offset ?? 0,
			query.institutionId,
			query.availability,
		);
		return GetSectionFinderListResponseDto.fromQueryResult(result);
	}

	@Get()
	@ApiOperation({ summary: 'List sections' })
	@ApiOkResponse({ type: GetSectionListResponseDto })
	async getSectionList(
		@Query() query: GetSectionListQueryDto,
	): Promise<GetSectionListResponseDto> {
		const result = await this.getSectionListQuery.execute({
			filterBy: query.filterBy,
			pagination: query.pagination,
		});
		return GetSectionListResponseDto.fromQueryResult(result);
	}

	@Get('by-slug/:slug')
	@ApiOperation({ summary: 'Get a section by slug' })
	@ApiParam({ name: 'slug' })
	@ApiOkResponse({ type: GetSectionResponseDto })
	@ApiNotFoundResponse({ description: 'Section not found' })
	async getSectionBySlug(@Param('slug') slug: string): Promise<GetSectionResponseDto> {
		return this.getSection({ slug });
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get a section by ID' })
	@ApiParam({ format: 'uuid', name: 'id' })
	@ApiOkResponse({ type: GetSectionResponseDto })
	@ApiNotFoundResponse({ description: 'Section not found' })
	async getSectionById(@Param('id', ParseUUIDPipe) id: string): Promise<GetSectionResponseDto> {
		return this.getSection({ id });
	}

	private async getSection(
		filterBy: { id?: string; slug?: string },
	): Promise<GetSectionResponseDto> {
		const result = await this.getSectionQuery.execute({ filterBy });
		if (!result.section) {
			throw new NotFoundException('Section not found');
		}

		return GetSectionResponseDto.fromEntity(result.section);
	}

}