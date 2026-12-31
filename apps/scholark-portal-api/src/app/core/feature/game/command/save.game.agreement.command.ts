import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { Publisher } from '../../publisher/model/publisher.entity';
import { isDocumentUrl } from '../model/document.url';
import { EulaRevision } from '../model/eula.revision.entity';
import { eulaDocument } from '../query/get.game.agreement.query';

@Injectable()
export class SaveGameAgreementCommand {

	constructor(private readonly em: EntityManager) {}

	async execute(publisherId: string, input: { title: string; version: string; documentUrl: string; published: boolean }, id?: string) {
		if (!isDocumentUrl(input.documentUrl) || !input.title.trim() || !input.version.trim()) {
			throw new BadRequestException('Provide a title, revision label, and HTTPS URL.');
		}
		return this.em.transactional(async (em) => {
			const publisher = await em.findOne(Publisher, { id: publisherId });
			if (!publisher) throw new NotFoundException();
			const revision = id ? await em.findOne(EulaRevision, { id, publisher: publisherId }, { lockMode: LockMode.PESSIMISTIC_WRITE }) : undefined;
			if (id && !revision) throw new NotFoundException();
			if (revision?.publishedAt) throw new ConflictException('A published agreement revision is immutable.');
			const existing = await em.findOne(EulaRevision, { publisher: publisherId, version: input.version.trim() });
			if (existing && existing.id !== id) throw new ConflictException('This agreement revision already exists.');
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
