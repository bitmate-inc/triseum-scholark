import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { isDocumentUrl } from '../model/document.url';
import { Game } from '../model/game.entity';
import { GameResource } from '../model/game.resource.entity';
import { GameVersion } from '../model/game.version.entity';
import { resourceDocument, type ResourceInput } from '../query/get.game.resource.list.query';

@Injectable()
export class SaveGameResourceCommand {

	constructor(private readonly em: EntityManager) {}

	async execute(gameId: string, input: ResourceInput, resourceId?: string) {
		const game = await this.em.findOne(Game, { id: gameId });
		if (!game) throw new NotFoundException();
		const resource = resourceId ? await this.em.findOne(GameResource, { id: resourceId, game: gameId }) : undefined;
		if (resourceId && !resource) throw new NotFoundException();
		const gameVersion = input.gameVersionId ? await this.em.findOne(GameVersion, { id: input.gameVersionId, game: gameId }) : null;
		if (input.gameVersionId && !gameVersion) throw new BadRequestException('Select a version of this game.');
		if (!isDocumentUrl(input.url) || !input.title.trim() || !input.group.trim()) {
			throw new BadRequestException('Provide a title, group, and HTTPS URL.');
		}
		const values = {
			game, gameVersion, title: input.title.trim(), description: input.description?.trim() || null,
			group: input.group.trim(), url: input.url.trim(), type: input.type, audience: input.audience, sortOrder: input.sortOrder,
			publishedAt: input.published ? resource?.publishedAt ?? new Date() : null
		};
		const record = resource ? this.em.assign(resource, values) : this.em.create(GameResource, values);
		await this.em.flush();
		return resourceDocument(record);
	}

}
