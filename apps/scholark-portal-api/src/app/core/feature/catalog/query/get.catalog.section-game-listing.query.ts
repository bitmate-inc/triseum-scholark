import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import { Type } from 'class-transformer';

import { addOrderBy, addPagination } from '../../../../../lib/database/mikro.orm.query';
import { GetListQueryData, GetListQueryResult } from '../../../../../lib/entity/query/get.list.query';
import { GetOneQueryData } from '../../../../../lib/entity/query/get.one.query';
import { GetListFilterByDto } from '../../../../../lib/entity/query/query.dto';
import { StaticFactory } from '../../../../../lib/factory/static.factory';
import { sectionListingAvailabilityFilter } from '../../education/model/section.game.availability';
import { SectionGameGradingRule } from '../../education/model/section.game.grading.rule.entity';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { normalizeCatalogSearchQuery } from './catalog.search';

export class GetCatalogSectionGameListingListFilterByDto extends GetListFilterByDto {

	institutionId?: string;
	sectionId?: string;
	gameId?: string;
	taxonomyTermId?: string;

}

export class GetCatalogSectionGameListingListQueryData extends GetListQueryData {

	@Type(() => GetCatalogSectionGameListingListFilterByDto)
	declare filterBy?: GetCatalogSectionGameListingListFilterByDto;

}

export class GetCatalogSectionGameListingListQueryResult extends GetListQueryResult {

	sectionGameListingList!: SectionGameListing[];
	gradingRuleByListingId!: Map<string, SectionGameGradingRule>;

}

export class GetCatalogSectionGameListingQueryData extends GetOneQueryData {

	includePreviousInviteTerms?: boolean;

}

export class GetCatalogSectionGameListingQueryResult extends StaticFactory {

	sectionGameListing?: SectionGameListing;
	gradingRule?: SectionGameGradingRule;

}

function addSectionGameListingRelations(
	queryBuilder: ReturnType<EntityRepository<SectionGameListing>['createQueryBuilder']>,
): void {
	queryBuilder
		.leftJoinAndSelect('sectionGameListing.section', 'section')
		.leftJoinAndSelect('section.institution', 'institution')
		.leftJoinAndSelect('section.instructorList', 'instructor')
		.leftJoinAndSelect('section.courseList', 'course')
		.leftJoinAndSelect('sectionGameListing.customization', 'customization')
		.leftJoinAndSelect('sectionGameListing.gameVersion', 'gameVersion')
		.leftJoinAndSelect('gameVersion.game', 'game')
		.leftJoinAndSelect('game.publisher', 'publisher')
		.leftJoinAndSelect('game.taxonomyList', 'gameTaxonomy')
		.leftJoinAndSelect('gameTaxonomy.taxonomyTerm', 'taxonomyTerm');
}

@Injectable()
export class GetCatalogSectionGameListingListQuery {

	constructor(
		@InjectRepository(SectionGameListing)
		private readonly sectionGameListingRepository: EntityRepository<SectionGameListing>,
	) {}

	async execute(data: GetCatalogSectionGameListingListQueryData): Promise<GetCatalogSectionGameListingListQueryResult> {
		const queryBuilder = this.sectionGameListingRepository.createQueryBuilder('sectionGameListing');

		addSectionGameListingRelations(queryBuilder);

		// MikroORM pages by root ID and counts distinct IDs for to-many joins.
		const { sql, parameters } = sectionListingAvailabilityFilter('"sectionGameListing"', new Date());
		queryBuilder.andWhere(sql, parameters);

		if (data.filterBy?.id) {
			queryBuilder.andWhere({ id: { $in: data.filterBy.id } });
		}

		if (data.filterBy?.institutionId) {
			queryBuilder.andWhere({ section: { institution: data.filterBy.institutionId } });
		}

		if (data.filterBy?.sectionId) {
			queryBuilder.andWhere({ section: data.filterBy.sectionId });
		}

		if (data.filterBy?.gameId) {
			queryBuilder.andWhere({ gameVersion: { game: data.filterBy.gameId } });
		}

		if (data.filterBy?.taxonomyTermId) {
			queryBuilder.andWhere({ gameVersion: { game: { taxonomyList: { taxonomyTerm: data.filterBy.taxonomyTermId } } } });
		}

		const searchQuery = data.filterBy?.q?.trim();

		if (searchQuery) {
			const searchPattern = `%${normalizeCatalogSearchQuery(searchQuery)}%`;
			queryBuilder.andWhere('(lower(game.title) like ? or lower(game.slug) like ?)', [searchPattern, searchPattern]);
		}

		addPagination(queryBuilder, data.pagination);
		addOrderBy(queryBuilder, data.orderBy, 'game.title', 'ASC');

		const [sectionGameListingList, totalItemCount] = await queryBuilder.getResultAndCount();

		const gradingRuleList = sectionGameListingList.length
			? await this.sectionGameListingRepository.getEntityManager().find(SectionGameGradingRule, {
				sectionGameListing: { $in: sectionGameListingList },
			})
			: [];
		const gradingRuleByListingId = new Map(gradingRuleList.map((rule) => [rule.sectionGameListing.id!, rule]));
		return { sectionGameListingList, totalItemCount, gradingRuleByListingId };
	}

}

@Injectable()
export class GetCatalogSectionGameListingQuery {

	constructor(
		@InjectRepository(SectionGameListing)
		private readonly sectionGameListingRepository: EntityRepository<SectionGameListing>,
	) {}

	async execute(data: GetCatalogSectionGameListingQueryData): Promise<GetCatalogSectionGameListingQueryResult> {
		if (!data.filterBy?.id) {
			return { sectionGameListing: undefined };
		}

		const queryBuilder = this.sectionGameListingRepository.createQueryBuilder('sectionGameListing');

		addSectionGameListingRelations(queryBuilder);

		const currentDate = new Date();
		queryBuilder.where({ id: data.filterBy.id });
		if (data.includePreviousInviteTerms) {
			// Historical invitations keep their original publication terms.
			queryBuilder.andWhere({
				endAt: { $gt: currentDate },
				$or: [{ licenseEndAt: null }, { licenseEndAt: { $gt: currentDate } }],
				publishedAt: { $lte: currentDate },
				revisionOf: { $ne: null },
				startAt: { $lte: currentDate },
			});
		} else {
			const { sql, parameters } = sectionListingAvailabilityFilter('"sectionGameListing"', currentDate);
			queryBuilder.andWhere(sql, parameters);
		}

		const sectionGameListing = await queryBuilder.getSingleResult();
		const gradingRule = sectionGameListing
			? await this.sectionGameListingRepository.getEntityManager().findOne(SectionGameGradingRule, { sectionGameListing })
			: null;
		return { sectionGameListing: sectionGameListing ?? undefined, gradingRule: gradingRule ?? undefined };
	}

}
