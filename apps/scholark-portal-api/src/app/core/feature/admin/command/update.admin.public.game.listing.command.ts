import { LockMode } from '@mikro-orm/core';
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException
} from '@nestjs/common';

import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { listingWindowsOverlap } from '../../game/model/listing.window.util';
import { PublicGameListing } from '../../game/model/public.game.listing.entity';
import { normalizePublicGameListingPriceGroupInputList, type PublicGameListingPriceGroupInput } from '../../game/model/public.game.listing.price.group.util';
import { GameVersionRepository } from '../../game/repository/game.version.repository';
import { PublicGameListingPriceGroupLanguageRepository } from '../../game/repository/public.game.listing.price.group.language.repository';
import { PublicGameListingPriceGroupRepository } from '../../game/repository/public.game.listing.price.group.repository';
import { PublicGameListingRepository } from '../../game/repository/public.game.listing.repository';

export interface UpdateAdminPublicGameListingCommandData {
	expectedRevision?: number;
	available?: boolean;
	gameVersionId?: string;
	priceGroupList?: PublicGameListingPriceGroupInput[];
	startAt?: Date;
	endAt?: Date | null;
	publishedAt?: Date | null;
}

@Injectable()
export class UpdateAdminPublicGameListingCommand {

	constructor(
		private readonly publicGameListingRepository: PublicGameListingRepository,
		private readonly gameVersionRepository: GameVersionRepository,
		private readonly priceGroupRepository: PublicGameListingPriceGroupRepository,
		private readonly priceGroupLanguageRepository: PublicGameListingPriceGroupLanguageRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
	) {}

	async execute(gameId: string, listingId: string, data: UpdateAdminPublicGameListingCommandData): Promise<PublicGameListing> {
		if (Object.entries(data).every(([key, value]) => key === 'expectedRevision' || value === undefined)) {
			throw new BadRequestException('At least one public listing field must be provided.');
		}

		return this.unitOfWork.transactional(async () => {
			const listing = await this.publicGameListingRepository.findForAdminUpdate(gameId, listingId);
			if (!listing) {
				throw new NotFoundException('Public game listing not found for this game.');
			}
			if (data.expectedRevision !== undefined && data.expectedRevision !== listing.editRevision) {
				throw new ConflictException('This record changed while you were editing. Reload it and try again.');
			}

			const startAt = data.startAt ?? listing.startAt!;
			const endAt = data.endAt === undefined ? listing.endAt : data.endAt ?? undefined;
			if (endAt && endAt <= startAt) {
				throw new BadRequestException('Listing end date must be after its start date.');
			}

			const gameVersionId = data.gameVersionId ?? listing.gameVersion.id!;
			const gameVersion = await this.gameVersionRepository.findOneBy({ id: gameVersionId, game: gameId }, { lockMode: LockMode.PESSIMISTIC_WRITE });
			if (!gameVersion) {
				throw new NotFoundException('Game version not found for this game.');
			}
			const existingListingList = await this.publicGameListingRepository.findByGameVersion(gameVersionId, listing.id);
			if (existingListingList.some((otherListing) => listingWindowsOverlap(otherListing.startAt!, otherListing.endAt, startAt, endAt))) {
				throw new ConflictException('Public game listing windows may not overlap for the same game version.');
			}

			const currentGroups = listing.priceGroupList.getItems().map(({ price, languageList }) => ({
				price, languageList: languageList.getItems().map(({ language }) => language),
			}));
			const priceGroups = data.priceGroupList
				? normalizePublicGameListingPriceGroupInputList(data.priceGroupList) : currentGroups;
			const priceGroupKeys = (groups: PublicGameListingPriceGroupInput[]) => groups.map(({ price, languageList }) =>
				JSON.stringify([price.currency, price.minorUnitAmount, [...languageList].sort()]),
			).sort().join('\n');
			const replacingGroups = priceGroupKeys(priceGroups) !== priceGroupKeys(currentGroups);
			const publication = data.publishedAt === undefined ? listing.publishedAt : data.publishedAt ?? undefined;
			if ((publication && (data.publishedAt !== undefined || gameVersionId !== listing.gameVersion.id)) && !gameVersion.runUrl) {
				throw new BadRequestException('The game version needs a browser runtime before publishing this listing.');
			}
			if (!replacingGroups && gameVersionId === listing.gameVersion.id
				&& (data.available === undefined || data.available === listing.isAvailable)
				&& startAt.getTime() === listing.startAt?.getTime()
				&& endAt?.getTime() === listing.endAt?.getTime()
				&& publication?.getTime() === listing.publishedAt?.getTime()) {
				return listing;
			}
			const archived = await this.publicGameListingRepository.preserveAcquisitionTerms(listing, replacingGroups);
			listing.gameVersion = gameVersion;
			listing.isAvailable = data.available ?? listing.isAvailable;
			listing.startAt = startAt;
			listing.endAt = endAt;
			if (data.publishedAt !== undefined) {
				listing.publishedAt = data.publishedAt ?? undefined;
			}
			if (archived) {
				for (const { price, languageList } of priceGroups) {
					const priceGroup = this.priceGroupRepository.create({ price, publicGameListing: listing });
					for (const language of languageList) {
						priceGroup.languageList.add(this.priceGroupLanguageRepository.create({ language, priceGroup, publicGameListing: listing }));
					}
					listing.priceGroupList.add(priceGroup);
				}
			}

			listing.editRevision += 1;
			await this.publicGameListingRepository.save(listing);
			return listing;
		});
	}

}