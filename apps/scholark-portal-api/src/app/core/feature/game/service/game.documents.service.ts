import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { InstructorUser } from '../../education/model/instructor.user.entity';
import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { Publisher } from '../../publisher/model/publisher.entity';
import { isDocumentUrl } from '../model/document.url';
import { EulaAcceptance } from '../model/eula.acceptance.entity';
import { EulaRevision } from '../model/eula.revision.entity';
import { Game } from '../model/game.entity';
import { GameLicense } from '../model/game.license.entity';
import { GameResource } from '../model/game.resource.entity';
import { GameVersion, isGameVersionSupported } from '../model/game.version.entity';

export type ResourceInput = Pick<GameResource, 'title' | 'group' | 'description' | 'url' | 'type' | 'audience' | 'sortOrder'> & {
	gameVersionId?: string | null;
	published: boolean;
};

const eulaDocument = (revision: EulaRevision) => ({
	id: revision.id, title: revision.title, version: revision.version, documentUrl: revision.documentUrl,
});

const resourceDocument = (resource: GameResource) => ({
	id: resource.id, gameVersionId: resource.gameVersion?.id, title: resource.title, description: resource.description,
	group: resource.group, type: resource.type, audience: resource.audience, url: resource.url,
	sortOrder: resource.sortOrder, publishedAt: resource.publishedAt,
});

@Injectable()
export class GameDocumentsService {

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

	async requiredAgreement(userId: string, versionId: string) {
		const version = await this.em.findOne(GameVersion, { id: versionId }, { populate: ['eulaRevision'], refresh: true });
		const revision = version?.eulaRevision;
		if (!revision || await this.em.findOne(EulaAcceptance, { user: userId, revision: revision.id })) return undefined;
		return eulaDocument(revision);
	}

	async accept(userId: string, licenseId: string, revisionId: string): Promise<void> {
		await this.em.transactional(async (em) => {
			const license = await em.findOne(GameLicense, { id: licenseId, user: userId });
			if (!license?.isActive()) throw new NotFoundException();
			const version = await em.findOneOrFail(GameVersion, { id: license.gameVersion.id },
				{ lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });
			if (!version.runUrl || !isGameVersionSupported(version)) throw new NotFoundException();
			if (version.eulaRevision?.id !== revisionId) throw new ConflictException('The assigned agreement changed. Reload and try again.');
			await em.upsert(EulaAcceptance, { user: userId, revision: revisionId, acceptedAt: new Date() },
				{ onConflictFields: ['user', 'revision'], onConflictAction: 'ignore' });
		});
	}

	async adminResources(gameId: string) {
		return (await this.em.find(GameResource, { game: gameId }, { orderBy: { sortOrder: 'ASC', title: 'ASC' } })).map(resourceDocument);
	}

	async saveResource(gameId: string, input: ResourceInput, resourceId?: string) {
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

	async adminAgreements(publisherId: string) {
		return (await this.em.find(EulaRevision, { publisher: publisherId }, { orderBy: { version: 'ASC' } }))
			.map((revision) => ({ ...eulaDocument(revision), publishedAt: revision.publishedAt }));
	}

	async saveAgreement(publisherId: string, input: { title: string; version: string; documentUrl: string; published: boolean }, id?: string) {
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

	async versionAgreement(gameId: string, versionId: string) {
		const version = await this.em.findOne(GameVersion, { id: versionId, game: gameId });
		if (!version) throw new NotFoundException();
		return { revisionId: version.eulaRevision?.id ?? null };
	}

	async assignAgreement(gameId: string, versionId: string, revisionId: string | null) {
		return this.em.transactional(async (em) => {
			const version = await em.findOne(GameVersion, { id: versionId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!version) throw new NotFoundException();
			const game = await em.findOneOrFail(Game, { id: gameId });
			const revision = revisionId ? await em.findOne(EulaRevision,
				{ id: revisionId, publisher: game.publisher.id, publishedAt: { $lte: new Date() } }) : null;
			if (revisionId && !revision) throw new BadRequestException('Select a published agreement from this publisher.');
			version.eulaRevision = revision;
			await em.flush();
			return { revisionId: revision?.id ?? null };
		});
	}

}
