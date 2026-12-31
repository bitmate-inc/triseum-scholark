import { LockMode } from '@mikro-orm/core';
import { Injectable } from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { ApplicationError } from '../../../shared/application.error';
import { isDocumentUrl } from '../model/document.url';
import { Game } from '../model/game.entity';
import { GameResource } from '../model/game.resource.entity';
import { GameVersion } from '../model/game.version.entity';
import { resourceDocument, type ResourceInput } from '../query/get.game.resource.list.query';

@Injectable()
export class SaveGameResourceCommand {

	constructor(private readonly unitOfWork: MikroOrmUnitOfWork) {}

	async execute(gameId: string, input: ResourceInput, resourceId?: string) {
		return this.unitOfWork.transactional(async (em) => {
			const game = await em.findOne(Game, { id: gameId });
			if (!game) throw new ApplicationError('not_found', 'Not Found');
			const resource = resourceId ? await em.findOne(GameResource, { id: resourceId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE }) : undefined;
			if (resourceId && !resource) throw new ApplicationError('not_found', 'Not Found');
			const gameVersion = input.gameVersionId ? await em.findOne(GameVersion, { id: input.gameVersionId, game: gameId }) : null;
			if (input.gameVersionId && !gameVersion) throw new ApplicationError('invalid_input', 'Select a version of this game.');
			if (!isDocumentUrl(input.url) || !input.title.trim() || !input.group.trim()) {
				throw new ApplicationError('invalid_input', 'Provide a title, group, and HTTPS URL.');
			}
			const values = {
				game, gameVersion, title: input.title.trim(), description: input.description?.trim() || null,
				group: input.group.trim(), url: input.url.trim(), type: input.type, audience: input.audience, sortOrder: input.sortOrder,
				publishedAt: input.published ? resource?.publishedAt ?? new Date() : null
			};
			const record = resource ? em.assign(resource, values) : em.create(GameResource, values);
			await em.flush();
			return resourceDocument(record);
		});
	}

}
