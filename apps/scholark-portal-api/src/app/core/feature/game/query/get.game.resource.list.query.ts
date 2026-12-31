import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable, NotFoundException } from '@nestjs/common';

import { InstructorUser } from '../../education/model/instructor.user.entity';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { Game } from '../model/game.entity';
import { GameLicense } from '../model/game.license.entity';
import { GameResource } from '../model/game.resource.entity';
import { GameVersion } from '../model/game.version.entity';
import { eulaDocument } from './get.game.agreement.query';

export type ResourceInput = Pick<GameResource, 'title' | 'group' | 'description' | 'url' | 'type' | 'audience' | 'sortOrder'> & {
	gameVersionId?: string | null;
	published: boolean;
};

export const resourceDocument = (resource: GameResource) => ({
	id: resource.id, gameVersionId: resource.gameVersion?.id, title: resource.title, description: resource.description,
	group: resource.group, type: resource.type, audience: resource.audience, url: resource.url,
	sortOrder: resource.sortOrder, publishedAt: resource.publishedAt,
});

@Injectable()
export class GetGameResourceListQuery {

	constructor(private readonly em: EntityManager) {}

	async publicResources(slug: string, versionId?: string) {
		const now = new Date();
		const game = await this.em.findOne(Game, { slug, publishedAt: { $lte: now } });
		if (!game) throw new NotFoundException();
		const version = versionId ? await this.em.findOne(GameVersion, { game: game.id, id: versionId }) : undefined;
		return this.resources(game.id!, version?.isPublished(now) ? version.id : undefined, ['public']);
	}

	async licenseDocuments(userId: string, licenseId: string) {
		const license = await this.em.findOne(GameLicense, { id: licenseId, user: userId }, { populate: ['gameVersion.game', 'gameVersion.eulaRevision'] });
		if (!license?.isActive()) throw new NotFoundException();
		const version = license.gameVersion;
		return {
			resources: await this.resources(version.game.id!, version.id, ['public', 'license_holder']),
			agreement: version.eulaRevision ? eulaDocument(version.eulaRevision) : undefined,
		};
	}

	async instructorResources(userId: string, listingId: string) {
		const instructor = await this.em.findOne(InstructorUser, { user: userId });
		const listing = instructor && await this.em.findOne(SectionGameListing,
			{ id: listingId, section: { instructorList: instructor.instructor.id } }, { populate: ['gameVersion.game'] });
		if (!listing) throw new NotFoundException();
		return this.resources(listing.gameVersion.game.id!, listing.gameVersion.id, ['public', 'license_holder', 'instructor']);
	}

	private async resources(gameId: string, versionId: string | undefined, audiences: GameResource['audience'][]) {
		return (await this.em.find(GameResource, {
			game: gameId,
			$or: versionId ? [{ gameVersion: null }, { gameVersion: versionId }] : [{ gameVersion: null }],
			audience: { $in: audiences }, publishedAt: { $lte: new Date() },
		}, { orderBy: { sortOrder: 'ASC', title: 'ASC', id: 'ASC' } })).map(resourceDocument);
	}

	async adminResources(gameId: string) {
		return (await this.em.find(GameResource, { game: gameId }, { orderBy: { sortOrder: 'ASC', title: 'ASC' } })).map(resourceDocument);
	}

}
