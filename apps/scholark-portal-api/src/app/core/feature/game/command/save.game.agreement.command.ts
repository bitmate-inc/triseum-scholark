import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import { Publisher } from '../../publisher/model/publisher.entity';
import { isDocumentUrl } from '../model/document.url';
import { EulaRevision } from '../model/eula.revision.entity';
import { eulaDocument } from '../query/get.game.agreement.query';

@Injectable()
export class SaveGameAgreementCommand {

	constructor(private readonly unitOfWork: MikroOrmUnitOfWork) {}

	async execute(publisherId: string, input: { title: string; version: string; documentUrl: string; published: boolean }, id?: string) {
		if (!isDocumentUrl(input.documentUrl) || !input.title.trim() || !input.version.trim()) {
			throw new ApplicationError('invalid_input', 'Provide a title, revision label, and HTTPS URL.');
		}
		return this.unitOfWork.transactional(async (em) => {
			const publisher = await em.findOne(Publisher, { id: publisherId });
			if (!publisher) throw new ApplicationError('not_found', 'Not Found');
			const revision = id ? await em.findOne(EulaRevision, { id, publisher: publisherId }, { lockMode: LockMode.PESSIMISTIC_WRITE }) : undefined;
			if (id && !revision) throw new ApplicationError('not_found', 'Not Found');
			if (revision?.publishedAt) throw new ApplicationError('conflict', 'A published agreement revision is immutable.');
			const existing = await em.findOne(EulaRevision, { publisher: publisherId, version: input.version.trim() });
			if (existing && existing.id !== id) throw new ApplicationError('conflict', 'This agreement revision already exists.');
			const data = {
				publisher, title: input.title.trim(), version: input.version.trim(), documentUrl: input.documentUrl.trim(),
				publishedAt: input.published ? new Date() : undefined
			};
			const saved = revision ? em.assign(revision, data) : em.create(EulaRevision, data);
			await em.flush();
			return { ...eulaDocument(saved), publishedAt: saved.publishedAt };
		});
	}

}
