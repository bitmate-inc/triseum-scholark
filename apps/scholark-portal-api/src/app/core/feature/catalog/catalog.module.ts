import { Module } from '@nestjs/common';

import { EducationModule } from '../education/education.module';
import { GameModule } from '../game/game.module';
import { TaxonomyModule } from '../taxonomy/taxonomy.module';
import { GetCatalogCourseListQuery, GetCatalogCourseQuery } from './query/get.catalog.course.query';
import { GetCatalogGameListQuery } from './query/get.catalog.game.list.query';
import { GetCatalogInstitutionListQuery, GetCatalogInstitutionQuery } from './query/get.catalog.institution.query';
import {
	GetCatalogSectionFinderListQuery,
	GetCatalogSectionListQuery,
	GetCatalogSectionQuery
} from './query/get.catalog.section.query';
import { GetCatalogSectionGameListingListQuery, GetCatalogSectionGameListingQuery } from './query/get.catalog.section-game-listing.query';
import { GetFeaturedGameListQuery } from './query/get.featured.game.list.query';
import { GetGameQuery } from './query/get.game.query';
import { GetUserLibraryQuery } from './query/get.user.library.query';

const educationCatalogQueryList = [
	GetCatalogInstitutionListQuery,
	GetCatalogInstitutionQuery,
	GetCatalogCourseListQuery,
	GetCatalogCourseQuery,
	GetCatalogSectionListQuery,
	GetCatalogSectionFinderListQuery,
	GetCatalogSectionQuery,
	GetCatalogSectionGameListingListQuery,
	GetCatalogSectionGameListingQuery,
];

@Module({
	exports: [
		GetCatalogGameListQuery,
		GetFeaturedGameListQuery,
		GetGameQuery,
		GetUserLibraryQuery,
		...educationCatalogQueryList,
	],
	imports: [TaxonomyModule, EducationModule, GameModule],
	providers: [
		GetCatalogGameListQuery,
		GetFeaturedGameListQuery,
		GetGameQuery,
		GetUserLibraryQuery,
		...educationCatalogQueryList,
	],
})
export class CatalogModule {}
