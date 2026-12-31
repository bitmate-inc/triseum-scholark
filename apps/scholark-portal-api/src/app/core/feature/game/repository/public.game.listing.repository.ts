import { EntityRepository, LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { PublicGameListing } from '../model/public.game.listing.entity';

@Injectable()
export class PublicGameListingRepository extends MikroOrmEntityRepository<PublicGameListing> {

	constructor(
		@InjectRepository(PublicGameListing) repository: EntityRepository<PublicGameListing>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(PublicGameListing, repository, transactionContext);
	}

	findByGameVersion(gameVersionId: string, excludingListingId?: string): Promise<PublicGameListing[]> {
		const where = excludingListingId
			? { gameVersion: gameVersionId, id: { $ne: excludingListingId } }
			: { gameVersion: gameVersionId };
		return this.repository.find({ ...where, revisionOf: null });
	}

	async findForAdminUpdate(gameId: string, listingId: string): Promise<PublicGameListing | undefined> {
		return (await this.repository.findOne(
			{ id: listingId, revisionOf: null, gameVersion: { game: gameId } },
			{
				lockMode: LockMode.PESSIMISTIC_WRITE,
				populate: ['priceGroupList.languageList'],
			},
		)) ?? undefined;
	}

	async findForAcquisition(id: string, historical = false, lockMode?: LockMode): Promise<PublicGameListing | undefined> {
		return (await this.repository.findOne(
			{
				id,
				isAvailable: true,
				...(historical ? {} : { revisionOf: null }),
			},
			{
				lockMode,
				populate: ['gameVersion.game', 'priceGroupList', 'priceGroupList.languageList', ...(historical ? ['gameVersion.runtimeHistory'] as const : [])],
			},
		)) ?? undefined;
	}

	// Keep the public URL on the editable listing and retain the terms linked to payments.
	async preserveAcquisitionTerms(listing: PublicGameListing, replacingPriceGroups: boolean): Promise<boolean> {
		const em = this.repository.getEntityManager() as EntityManager;
		const [archive] = await em.execute<{ id: string }[]>(`
			INSERT INTO public_game_listing (game_version_id, is_available, created_at, published_at, start_at, end_at, revision_of)
			SELECT game_version_id, is_available, created_at, published_at, start_at, end_at, id
			FROM public_game_listing WHERE id = ?
			AND (? OR EXISTS (SELECT 1 FROM game_payment_attempt WHERE public_listing_id = public_game_listing.id)
				OR EXISTS (SELECT 1 FROM game_acquisition WHERE public_listing_id = public_game_listing.id))
			RETURNING id
		`, [listing.id, replacingPriceGroups]);
		if (!archive) return false;

		await em.execute('UPDATE public_game_listing_price_group SET public_game_listing_id = ? WHERE public_game_listing_id = ?', [archive.id, listing.id]);
		await em.execute('UPDATE public_game_listing_price_group_language SET public_game_listing_id = ? WHERE public_game_listing_id = ?', [archive.id, listing.id]);
		await em.execute('UPDATE game_payment_attempt SET public_listing_id = ? WHERE public_listing_id = ?', [archive.id, listing.id]);
		await em.execute('UPDATE game_acquisition SET public_listing_id = ? WHERE public_listing_id = ?', [archive.id, listing.id]);
		await em.populate(listing, ['priceGroupList.languageList'], { refresh: true });
		return true;
	}

}
