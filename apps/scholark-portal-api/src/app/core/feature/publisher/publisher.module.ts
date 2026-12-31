import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

import { Publisher } from './model/publisher.entity';
import { PublisherMember } from './model/publisher.member.entity';
import { GetPublisherAccessQuery } from './query/get.publisher.access.query';
import { GetPublisherRevenueReportQuery } from './query/get.publisher.revenue.report.query';
import { GetPublisherUsageReportQuery } from './query/get.publisher.usage.report.query';
import { PublisherMemberRepository } from './repository/publisher.member.repository';
import { PublisherRepository } from './repository/publisher.repository';

@Module({
	imports: [MikroOrmModule.forFeature([Publisher, PublisherMember])],
	exports: [PublisherRepository, PublisherMemberRepository, GetPublisherAccessQuery, GetPublisherRevenueReportQuery, GetPublisherUsageReportQuery],
	providers: [PublisherRepository, PublisherMemberRepository, GetPublisherAccessQuery, GetPublisherRevenueReportQuery, GetPublisherUsageReportQuery],
})
export class PublisherFeatureModule {}
