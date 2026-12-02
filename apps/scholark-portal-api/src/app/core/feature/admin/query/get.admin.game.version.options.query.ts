import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import type { PaginationDto } from '../../../../../lib/entity/query/query.dto';
import { GameCustomization } from '../../game/model/game.customization.entity';
import { GameVersion } from '../../game/model/game.version.entity';

@Injectable()
export class GetAdminGameVersionOptionsQuery {

	constructor(private readonly entityManager: EntityManager) {}

	async execute(pagination?: PaginationDto) {
		const [versionList, totalItemCount] = await this.entityManager.findAndCount(GameVersion, {}, {
			fields: ['id', 'game.id', 'game.title', 'publisherVersion', 'supportedUntil'],
			populate: ['game'],
			orderBy: { game: { title: 'ASC', id: 'ASC' }, publisherVersion: 'DESC', id: 'ASC' },
			limit: Math.max(1, Math.min(100, Math.trunc(pagination?.limit ?? 100))),
			offset: Math.max(0, Math.trunc(pagination?.offset ?? 0)),
		});
		const ids = versionList.map(({ id }) => id!);
		const customizationList = ids.length ? await this.entityManager.find(
			GameCustomization,
			{ gameVersion: { $in: ids } },
			{ fields: ['id', 'gameVersion.id', 'createdAt', 'publishedAt'], orderBy: { createdAt: 'ASC', id: 'ASC' } },
		) : [];
		const customizationByVersion = new Map<string, typeof customizationList>();
		for (const customization of customizationList) {
			const versionId = customization.gameVersion.id!;
			const list = customizationByVersion.get(versionId);
			if (list) list.push(customization);
			else customizationByVersion.set(versionId, [customization]);
		}

		return {
			totalItemCount,
			optionList: versionList.map((version) => ({
				id: version.id!,
				gameId: version.game.id!,
				gameTitle: version.game.title,
				publisherVersion: version.publisherVersion,
				supportedUntil: version.supportedUntil ?? undefined,
				customizationList: customizationByVersion.get(version.id!) ?? [],
			})),
		};
	}

}
