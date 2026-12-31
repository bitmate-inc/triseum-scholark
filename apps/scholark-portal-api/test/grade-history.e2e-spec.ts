import { EntityManager, MikroORM } from '@mikro-orm/postgresql';

import { acquisitionRevenueCte } from '../src/app/core/feature/acquisition/query/acquisition.revenue.sql';
import { ExtendAdminSectionGameLicensesCommand } from '../src/app/core/feature/admin/command/extend.admin.section.game.licenses.command';
import { GetInstructorSectionQuery } from '../src/app/core/feature/education/query/get.instructor.portal.query';
import { GetInstructorProgressStatisticsQuery } from '../src/app/core/feature/education/query/get.instructor.progress.statistics.query';
import { getListingAcquisitionCodes } from '../src/app/core/feature/education/query/get.listing.acquisition.codes';
import { GameLicense } from '../src/app/core/feature/game/model/game.license.entity';
import { GameProgressSnapshot } from '../src/app/core/feature/gameplay/model/game.progress.snapshot.entity';
import { GameProgressSnapshotRepository } from '../src/app/core/feature/gameplay/repository/game.progress.snapshot.repository';
import { CalculateGameLicenseGradeCommand } from '../src/app/core/feature/grading/command/calculate.game.license.grade.command';
import { GameGradeResult } from '../src/app/core/feature/grading/model/game.grade.result.entity';
import { SectionGameGradingRule } from '../src/app/core/feature/grading/model/section.game.grading.rule.entity';
import { findEffectiveGradeResults } from '../src/app/core/feature/grading/query/find.effective.grade.results';
import { GameGradeResultRepository } from '../src/app/core/feature/grading/repository/game.grade.result.repository';
import { SectionGameGradingRuleRepository } from '../src/app/core/feature/grading/repository/section.game.grading.rule.repository';
import { GetPublisherRevenueReportQuery } from '../src/app/core/feature/publisher/query/get.publisher.revenue.report.query';
import { GetPublisherUsageReportQuery } from '../src/app/core/feature/publisher/query/get.publisher.usage.report.query';
import { MikroOrmTransactionContext } from '../src/lib/database/mikro.orm.transaction.context';
import { MikroOrmUnitOfWork } from '../src/lib/database/mikro.orm.unit.of.work';
import loadConfig from '../src/mikro-orm.config';

describe('Frozen grade history (e2e)', () => {
	it('keeps the last pre-cutoff submission when its content repeats', async () => {
		const orm = await MikroORM.init(await loadConfig());
		try {
			const manager = orm.em.fork() as EntityManager;
			const context = new MikroOrmTransactionContext();
			const unitOfWork = new MikroOrmUnitOfWork(manager, context);
			const ruleRepository = new SectionGameGradingRuleRepository(manager.getRepository(SectionGameGradingRule), context);
			const progressRepository = new GameProgressSnapshotRepository(manager.getRepository(GameProgressSnapshot), context);
			const gradeRepository = new GameGradeResultRepository(manager.getRepository(GameGradeResult), context);
			const gradeCommand = new CalculateGameLicenseGradeCommand(gradeRepository);
			const rollback = new Error('Rollback test data');

			await expect(unitOfWork.transactional(async () => {
				const em = context.getEntityManager() as typeof manager;
				const [{ id }] = await em.execute<{ id: string }[]>(`
					WITH learner AS (
						INSERT INTO user_account (email, created_at, updated_at)
						VALUES (gen_random_uuid() || '@test.invalid', now(), now()) RETURNING id
					), school AS (
						INSERT INTO institution (name, slug, created_at, updated_at)
						VALUES ('Grade fixture', gen_random_uuid(), now(), now()) RETURNING id
					), class AS (
						INSERT INTO section (institution_id, name, code, slug, language, created_at, updated_at)
						SELECT id, 'Grade fixture', gen_random_uuid(), gen_random_uuid(), 'en', now(), now()
						FROM school RETURNING id
					), studio AS (
						INSERT INTO publisher (name, slug) VALUES ('Grade fixture', gen_random_uuid()) RETURNING id
					), title AS (
						INSERT INTO game (title, slug, publisher_id)
						SELECT 'Grade fixture', gen_random_uuid(), id FROM studio RETURNING id
					), version AS (
						INSERT INTO game_version (game_id, publisher_version, run_url, progress_structure, created_at)
						SELECT id, '1.0', 'https://example.test/', '{"schemaVersion":1,"sectionList":[{"sectionIndex":"1","label":"Level 1","metricList":[{"key":"powerScore","label":"Power score"}]}]}', now() FROM title RETURNING id
					), listing AS (
						INSERT INTO section_game_listing (
							section_id, game_version_id, language, course_type, designated_payor, start_at, end_at, created_at, updated_at
						)
						SELECT class.id, version.id, 'en', 'standard', 'student', '2029-01-01', '2030-01-01', now(), now()
						FROM class CROSS JOIN version RETURNING id
					), rule AS (
						INSERT INTO section_game_grading_rule (section_game_listing_id, created_by_id, config, created_at)
						SELECT listing.id, learner.id,
							'{"schemaVersion":1,"progressSchemaVersion":1,"method":"completion_threshold","sectionIndexList":[],"scoreMaximum":10,"completionThresholdPercent":50}',
							'2029-01-01'
						FROM listing CROSS JOIN learner
					)
					INSERT INTO game_license (user_id, section_game_listing_id, game_version_id, language, course_type, start_at, end_at, created_at)
					SELECT learner.id, listing.id, version.id, 'en', 'standard', '2029-01-01', '2031-01-01', now()
					FROM learner CROSS JOIN listing CROSS JOIN version RETURNING id
				`);
				const license = await em.findOneOrFail(GameLicense, { id }, { populate: ['gameVersion', 'sectionGameListing'] });
				const listing = license.sectionGameListing!;
				const rule = (await ruleRepository.findForListing(listing.id!))!;

				for (const [timestamp, completionPercent] of [
					['2029-12-28T00:00:00Z', 30],
					['2029-12-28T00:00:01Z', 30],
					['2029-12-29T00:00:00Z', 80],
					['2029-12-29T00:00:00Z', 30],
					['2030-01-02T00:00:00Z', 100],
				] as const) {
					await progressRepository.replace({
						gameLicense: license,
						content: { summary: { completed: true, completionPercent } },
						schemaVersion: 1,
						updatedAt: new Date(timestamp),
					});
				}

				expect(await em.count(GameGradeResult, { gameLicense: license })).toBe(0);
				const cutoffSnapshot = await em.findOneOrFail(GameProgressSnapshot, { gameLicense: license }, { refresh: true });
				await gradeCommand.freezeBatch([license], [cutoffSnapshot], rule, listing.endAt);
				expect(await findEffectiveGradeResults(em, [license], [rule], new Date('2030-01-03T00:00:00Z'))).toEqual([]);
				listing.gradesFrozenAt = new Date('2030-01-02T00:00:00Z');
				await em.flush();
				const [grade] = await findEffectiveGradeResults(em, [license], [rule], new Date('2030-01-03T00:00:00Z'));
				expect(grade.content.scoreGiven).toBe(0);
				await em.execute(`
					INSERT INTO publisher_member (publisher_id, user_id)
					SELECT game.publisher_id, license.user_id
					FROM game_license AS license
					JOIN game_version AS version ON version.id = license.game_version_id
					JOIN game ON game.id = version.game_id
					WHERE license.id = ?
				`, [id]);
				await em.execute(`
					INSERT INTO game_acquisition (user_id, license_id, mechanism, price_minor_unit_amount, price_currency, created_at)
					SELECT user_id, id, 'user_paid', 2500, 'USD', '2029-12-29T12:00:00Z' FROM game_license WHERE id = ?
				`, [id]);
				const report = await new GetPublisherRevenueReportQuery(em).execute(
					license.user.id!,
					{ from: '2029-12-01', to: '2029-12-31' },
				);
				expect(report.reportList).toEqual([expect.objectContaining({ paidSalesMinorUnitAmount: 2500 })]);
				expect(report.timeSeriesList).toEqual([
					expect.objectContaining({ bucketStartAt: '2029-12-29', paidSalesMinorUnitAmount: 2500 }),
				]);
				await em.execute(`
					INSERT INTO game_play_event (game_license_id, game_version_id, event_id, event_type, schema_version, payload, occurred_at, received_at)
					SELECT license.id, license.game_version_id, gen_random_uuid(), 'played', 1, '{}', activity.at, now()
					FROM game_license AS license CROSS JOIN unnest(ARRAY[
						'2029-12-01T00:00:00Z'::timestamptz, '2029-12-31T23:59:59Z', '2030-01-01T00:00:00Z'
					]) AS activity(at) WHERE license.id = ?
				`, [id]);
				const usage = new GetPublisherUsageReportQuery(em);
				const range = { from: '2029-12-01', to: '2029-12-31', gameId: report.reportList[0].gameId };
				const activity = await usage.execute(license.user.id!, range);
				expect(activity.total).toMatchObject({ eventCount: 2, learnerCount: 1 });
				expect(activity.timeSeriesList.map((item) => item.bucketStartAt)).toEqual(['2029-12-01', '2029-12-31']);
				expect(JSON.stringify(activity)).not.toContain(license.user.id!);
				expect((await usage.execute(crypto.randomUUID(), range)).reportList).toEqual([]);
				await em.execute(`
					WITH teacher AS (
						INSERT INTO instructor (name, slug) VALUES ('Roster fixture', gen_random_uuid()) RETURNING id
					), membership AS (
						INSERT INTO instructor_user (instructor_id, user_id, created_at)
						SELECT id, ?, now() FROM teacher
					)
					INSERT INTO section_instructor_list (section_id, instructor_id)
					SELECT listing.section_id, teacher.id FROM section_game_listing AS listing, teacher WHERE listing.id = ?
				`, [license.user.id, listing.id]);
				await em.execute(`
					WITH student AS (
						INSERT INTO user_account (email, created_at, updated_at)
						SELECT 'roster-' || gen_random_uuid() || '@test.invalid', now(), now()
						FROM generate_series(1, 51) RETURNING id
					)
					INSERT INTO game_license (user_id, section_game_listing_id, game_version_id, language, course_type, start_at, end_at, created_at)
					SELECT student.id, listing.id, listing.game_version_id, 'en', 'standard', listing.start_at, listing.end_at, now()
					FROM student CROSS JOIN section_game_listing AS listing WHERE listing.id = ?
				`, [listing.id]);
				const rosterQuery = new GetInstructorSectionQuery(em);
				const rosterArgs = { listingId: listing.id, search: 'roster-' };
				const firstPage = await rosterQuery.execute(license.user.id!, listing.section.id!, rosterArgs);
				const secondPage = await rosterQuery.execute(license.user.id!, listing.section.id!, { ...rosterArgs, offset: 50 });
				expect(firstPage?.rosterCountByListingId.get(listing.id!)).toBe(51);
				expect(firstPage?.gameLicenseList).toHaveLength(50);
				expect(secondPage?.gameLicenseList).toHaveLength(1);
				expect(firstPage?.gameLicenseList.map(({ id }) => id)).not.toContain(secondPage?.gameLicenseList[0].id);
				const reversed = await rosterQuery.execute(license.user.id!, listing.section.id!, {
					...rosterArgs, sortBy: 'student', sortDirection: 'desc',
				});
				expect(reversed?.gameLicenseList[0].id).toBe(secondPage?.gameLicenseList[0].id);
				for (const sortBy of ['progress', 'lastReport'] as const) {
					const sorted = await rosterQuery.execute(license.user.id!, listing.section.id!, {
						listingId: listing.id, sortBy, sortDirection: 'desc',
					});
					expect(sorted?.gameLicenseList[0].id).toBe(license.id);
				}

				await progressRepository.replace({
					gameLicense: license, schemaVersion: 1, updatedAt: new Date('2030-01-03T00:00:00Z'),
					content: { sectionList: [{ sectionIndex: '1', completed: true, metrics: { powerScore: 37 } }] },
				});
				expect(await new GetInstructorProgressStatisticsQuery(em).execute(license.user.id!, listing.section.id!, listing.id!)).toEqual({
					studentCount: 52,
					reportingCount: 1,
					levels: [{ sectionIndex: '1', label: 'Level 1', completedCount: 1 }],
				});
				const [{ code_id }] = await em.execute<{ code_id: string }[]>(`
					WITH code AS (
						INSERT INTO acquisition_code (section_game_listing_id, code_digest, code_suffix, expires_at, created_at)
						VALUES (?, gen_random_uuid(), 'ABCD', '2100-01-01', now()) RETURNING id
					)
					INSERT INTO acquisition_code_redemption (acquisition_code_id, redeemed_by_id, redeemed_at)
					SELECT id, ?, now() FROM code RETURNING acquisition_code_id AS code_id
				`, [listing.id, license.user.id]);
				expect(await getListingAcquisitionCodes(em, listing.id!)).toEqual([
					expect.objectContaining({ id: code_id, codeSuffix: 'ABCD', usedCount: 1 }),
				]);

				await em.execute(`
					UPDATE section_game_listing SET designated_payor = 'institution', included_license_quantity = 0,
						included_license_price_currency = 'USD', included_license_price_minor_unit_amount = 0,
						additional_license_price_currency = 'USD', additional_license_price_minor_unit_amount = 200,
						institution_price_history = '[{"effectiveUntil":"2029-12-30T00:00:00Z","includedMinorUnits":0,"additionalMinorUnits":100}]'
					WHERE id = ?
				`, [listing.id]);
				await em.execute(`
					INSERT INTO game_acquisition (user_id, license_id, section_game_listing_id, mechanism,
						price_minor_unit_amount, price_currency, created_at)
					SELECT license.user_id, license.id, license.section_game_listing_id, 'institution_funded', 0, 'USD', date
					FROM unnest(ARRAY[?::uuid, ?::uuid], ARRAY['2029-12-29'::date, '2029-12-31'::date]) AS acquisitions(id, date)
					JOIN game_license AS license ON license.id = acquisitions.id
				`, [firstPage!.gameLicenseList[0]!.id, firstPage!.gameLicenseList[1]!.id]);
				expect(await em.execute(`
					${acquisitionRevenueCte}
					SELECT institution_amount::int AS amount FROM acquisition_revenue
					WHERE section_game_listing_id = ? AND institution_license_count = 1 ORDER BY created_at
				`, [listing.id])).toEqual([{ amount: 100 }, { amount: 200 }]);

				const endAt = new Date('2032-01-01T00:00:00Z');
				await new ExtendAdminSectionGameLicensesCommand(em).execute(listing.id!, [license.id!], endAt);
				await em.refresh(license);
				expect(license.endAt).toEqual(endAt);

				throw rollback;
			})).rejects.toBe(rollback);
		} finally {
			await orm.close();
		}
	});
});
