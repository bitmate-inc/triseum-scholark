import { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { EducationCatalogStatus } from '../model/education.catalog.status';
import { Section } from '../model/section.entity';

@Injectable()
export class SectionRepository extends MikroOrmEntityRepository<Section> {

	constructor(
		@InjectRepository(Section) repository: EntityRepository<Section>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(Section, repository, transactionContext);
	}

	countActiveByInstitution(institutionId: string): Promise<number> {
		return this.repository.count({ institution: institutionId, status: EducationCatalogStatus.ACTIVE });
	}

}