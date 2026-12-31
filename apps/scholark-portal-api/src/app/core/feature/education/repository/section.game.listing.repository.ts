import { EntityRepository, LockMode } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import type { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';

import { MikroOrmEntityRepository } from '../../../../../lib/database/mikro.orm.entity.repository';
import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { SectionGameListing } from '../model/section.game.listing.entity';

@Injectable()
export class SectionGameListingRepository extends MikroOrmEntityRepository<SectionGameListing> {

	constructor(
		@InjectRepository(SectionGameListing) repository: EntityRepository<SectionGameListing>,
		transactionContext: MikroOrmTransactionContext,
	) {
		super(SectionGameListing, repository, transactionContext);
	}

	async findForInstructor(id: string, sectionId: string, instructorId: string, lockMode?: LockMode): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id, section: { id: sectionId, instructorList: instructorId } },
			{ lockMode, populate: ['gameVersion.game', 'section', 'customization'] },
		)) ?? undefined;
	}

	findBySectionAndGameVersion(
		sectionId: string,
		gameVersionId: string,
		excludingListingId?: string,
	): Promise<SectionGameListing[]> {
		const where = excludingListingId
			? { section: sectionId, gameVersion: gameVersionId, id: { $ne: excludingListingId } }
			: { section: sectionId, gameVersion: gameVersionId };
		return this.repository.find({ ...where, revisionOf: null });
	}

	async findForLicenseIssuance(id: string, historical = false): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id },
			{
				lockMode: LockMode.PESSIMISTIC_WRITE,
				populate: ['section.institution', 'customization', 'gameVersion.game', ...(historical ? ['gameVersion.runtimeHistory'] as const : [])],
			},
		)) ?? undefined;
	}

	async findForAcquisition(id: string, lockMode?: LockMode): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ id, revisionOf: null, publishedAt: { $lte: new Date() } },
			{
				lockMode,
				populate: [
					'section.institution',
					'customization',
					'gameVersion.game',
					'gameVersion.game.publisher',
					'gameVersion.game.taxonomyList.taxonomyTerm',
				] as never,
			},
		)) ?? undefined;
	}

	async findDueForGradeFreeze(now: Date): Promise<SectionGameListing | undefined> {
		return (await this.repository.findOne(
			{ gradesFrozenAt: null, endAt: { $lt: now }, $or: [{ gradeFreezeRetryAt: null }, { gradeFreezeRetryAt: { $lte: now } }] },
			{ orderBy: { endAt: 'ASC', id: 'ASC' }, lockMode: LockMode.PESSIMISTIC_PARTIAL_WRITE, refresh: true },
		)) ?? undefined;
	}


	async deferGradeFreeze(listing: SectionGameListing, now: Date): Promise<void> {
		const failureCount = listing.gradeFreezeFailureCount + 1;
		const retryDelay = Math.min(300_000, 5_000 * 2 ** (failureCount - 1));
		await this.repository.nativeUpdate({
			id: listing.id,
			gradesFrozenAt: null,
			gradeFreezeCursor: listing.gradeFreezeCursor ?? null,
			gradeFreezeFailureCount: listing.gradeFreezeFailureCount,
			updatedAt: listing.updatedAt,
		}, {
			gradeFreezeFailureCount: failureCount,
			gradeFreezeRetryAt: new Date(now.getTime() + retryDelay),
		});
	}

	// Keep issued licenses, codes and grading rules attached to their original assignment.
	async preserveAcquisitionTerms(listing: SectionGameListing): Promise<boolean> {
		const em = this.repository.getEntityManager() as EntityManager;
		const relationshipTables = [
			'game_license', 'game_payment_attempt', 'game_acquisition', 'acquisition_code',
			'section_game_grading_rule', 'game_license_power_score',
		];
		const hasRelationships = relationshipTables.map((table) =>
			`EXISTS (SELECT 1 FROM ${table} WHERE section_game_listing_id = listing.id)`,
		).join(' OR ');
		const [archive] = await em.execute<{ id: string }[]>(`
			INSERT INTO section_game_listing (
				section_id, course_id, game_version_id, language, course_type, designated_payor,
				price_currency, price_minor_unit_amount,
				included_license_price_currency, included_license_price_minor_unit_amount,
				additional_license_price_currency, additional_license_price_minor_unit_amount,
				institution_price_history, institution_package_recorded, included_license_quantity,
				license_duration_days, license_end_at, customization_id, start_at, end_at, grades_frozen_at,
				grade_freeze_cursor, grade_freeze_failure_count, grade_freeze_retry_at, published_at, created_at, updated_at, revision_of
			)
			SELECT section_id, course_id, game_version_id, language, course_type, designated_payor,
				price_currency, price_minor_unit_amount,
				included_license_price_currency, included_license_price_minor_unit_amount,
				additional_license_price_currency, additional_license_price_minor_unit_amount,
				institution_price_history,
				institution_package_recorded OR published_at IS NULL
					OR GREATEST(start_at, published_at) > now() OR GREATEST(start_at, published_at) >= end_at,
				included_license_quantity,
				license_duration_days, license_end_at, customization_id, start_at, end_at, grades_frozen_at,
				grade_freeze_cursor, grade_freeze_failure_count, grade_freeze_retry_at, published_at, created_at, updated_at, id
			FROM section_game_listing AS listing
			WHERE id = ? AND (
				${hasRelationships}
				OR (designated_payor = 'institution' AND NOT institution_package_recorded
					AND published_at IS NOT NULL AND GREATEST(start_at, published_at) <= now()
					AND GREATEST(start_at, published_at) < end_at)
			)
			RETURNING id
		`, [listing.id]);
		if (!archive) return false;

		for (const table of relationshipTables) {
			await em.execute(`UPDATE ${table} SET section_game_listing_id = ? WHERE section_game_listing_id = ?`, [archive.id, listing.id]);
		}

		const packageStarted = listing.designatedPayor === 'institution' && listing.publishedAt
			&& Math.max(listing.startAt.getTime(), listing.publishedAt.getTime()) < listing.endAt.getTime()
			&& Math.max(listing.startAt.getTime(), listing.publishedAt.getTime()) <= Date.now();
		listing.institutionPackageRecorded ||= Boolean(packageStarted);
		return true;
	}

}
