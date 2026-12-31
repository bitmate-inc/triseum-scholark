import {
	LockMode,
	MikroORM,
	RequestContext
} from '@mikro-orm/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import type { Transporter } from 'nodemailer';
import Stripe from 'stripe';
import request from 'supertest';

import { hashAccountAuthToken } from '../src/app/core/feature/account/auth/token/account.auth-token.hash';
import { RegisterUserCommand, RegisterUserCommandData } from '../src/app/core/feature/account/command/auth/register.user.command';
import { AccountAuthToken, AccountAuthTokenType } from '../src/app/core/feature/account/model/account.auth-token.entity';
import { AccountIdentity } from '../src/app/core/feature/account/model/account.identity.entity';
import { AccountIdentityRepository } from '../src/app/core/feature/account/repository/account.identity.repository';
import { FulfillGamePaymentCommand } from '../src/app/core/feature/acquisition/command/fulfill.game.payment.command';
import { GameAcquisition, GameAcquisitionMechanism } from '../src/app/core/feature/acquisition/model/game.acquisition.entity';
import { GameAcquisitionEvent } from '../src/app/core/feature/acquisition/model/game.acquisition.event.entity';
import { GamePaymentAttempt, GamePaymentAttemptStatus } from '../src/app/core/feature/acquisition/model/game.payment.attempt.entity';
import { GetUserPaymentAttemptListQuery } from '../src/app/core/feature/acquisition/query/get.user.payment.attempt.list.query';
import { UpdateAdminGameVersionCommand } from '../src/app/core/feature/admin/command/update.admin.game.version.command';
import { UpdateAdminSectionGameListingCommand } from '../src/app/core/feature/admin/command/update.admin.section.game.listing.command';
import { AcquisitionCode } from '../src/app/core/feature/education/model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../src/app/core/feature/education/model/acquisition.code.redemption.entity';
import { digestAcquisitionCode, getAcquisitionCodeSuffix } from '../src/app/core/feature/education/model/acquisition.code.util';
import { EducationCatalogStatus } from '../src/app/core/feature/education/model/education.catalog.status';
import { Institution } from '../src/app/core/feature/education/model/institution.entity';
import { Instructor } from '../src/app/core/feature/education/model/instructor.entity';
import { InstructorInvitation } from '../src/app/core/feature/education/model/instructor.invitation.entity';
import { InstructorUser } from '../src/app/core/feature/education/model/instructor.user.entity';
import { Section } from '../src/app/core/feature/education/model/section.entity';
import { SectionGameListing , SectionGameListingDesignatedPayor } from '../src/app/core/feature/education/model/section.game.listing.entity';
import { GameLicense } from '../src/app/core/feature/game/model/game.license.entity';
import { GameVersion } from '../src/app/core/feature/game/model/game.version.entity';
import { getListingAvailability, listingAvailabilitySql } from '../src/app/core/feature/game/model/listing.availability';
import { GameVersionRepository } from '../src/app/core/feature/game/repository/game.version.repository';
import { GameProgressSnapshot } from '../src/app/core/feature/gameplay/model/game.progress.snapshot.entity';
import { CalculateGameLicenseGradeCommand } from '../src/app/core/feature/grading/command/calculate.game.license.grade.command';
import { FreezeDueSectionGradesCommand } from '../src/app/core/feature/grading/command/freeze.due.section.grades.command';
import { GameGradeResult } from '../src/app/core/feature/grading/model/game.grade.result.entity';
import { SectionGameGradingRule } from '../src/app/core/feature/grading/model/section.game.grading.rule.entity';
import { SupportMessage } from '../src/app/core/feature/support/model/support.message.entity';
import { SupportTicket } from '../src/app/core/feature/support/model/support.ticket.entity';
import { SupportTicketEvent } from '../src/app/core/feature/support/model/support.ticket.event.entity';
import { User, UserStatus } from '../src/app/core/feature/user/model/user.entity';
import { RedisExpressSessionRevoker } from '../src/app/core/infrastructure/auth/transport/express-session/redis.express-session.revoker';
import { MailerClient } from '../src/app/core/infrastructure/nodemailer/nodemailer.module';
import { StripeClient } from '../src/app/core/infrastructure/stripe/stripe.module';
import { Currency } from '../src/app/core/shared/commerce/model/currency';
import { Money } from '../src/app/core/shared/commerce/model/money.entity';
import { configureApp } from '../src/app/server';
import { BCryptPasswordEncoder } from '../src/lib/security/encoder/bcrypt.password-encoder';
import { WwwModule } from './../src/app/www/www.module';

describe('AppController (e2e)', () => {
	let app: NestExpressApplication;
	const unexpectedPaymentCall = jest.fn(() => {
		throw new Error('Unexpected Stripe call in the offline test suite');
	});

	beforeAll(async () => {
		process.env.STRIPE_WEBHOOK_SECRET = 'whsec_e2e';
		process.env.GAME_PROXY_ENABLED = 'true';
		if (!process.env.GAME_PROXY_PUBLIC_ORIGIN?.trim()) {
			process.env.GAME_PROXY_ALLOW_SAME_ORIGIN_DEV = 'true';
		}

		const moduleFixture: TestingModule = await Test.createTestingModule({
			imports: [WwwModule],
		})
			.overrideProvider(StripeClient())
			.useValue({
				checkout: { sessions: { create: unexpectedPaymentCall, retrieve: unexpectedPaymentCall } },
				paymentIntents: { retrieve: unexpectedPaymentCall },
				webhooks: Stripe.webhooks,
			})
			.compile();

		app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
		// Drive each freeze batch explicitly so reads between batches are deterministic.
		jest.spyOn(app.get(FreezeDueSectionGradesCommand), 'onApplicationBootstrap').mockImplementation(() => undefined);
		await configureApp(app);
		// Keep one ephemeral listener for all agents instead of rebinding on each request.
		await app.listen(0, '127.0.0.1');
	});

	it('/api/v1/health/alive (GET)', () => {
		return request(app.getHttpServer())
			.get('/api/v1/health/alive')
			.expect(200)
			.expect('');
	});

	it('verifies the exact webhook bytes and rejects a different signed body', async () => {
		const payload = '{  "id": "test", "type": "ignored" }';
		const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_e2e' });
		const send = (body: string) => request(app.getHttpServer()).post('/api/v1/stripe/webhook')
			.set('stripe-signature', signature).type('json').send(body);
		await send(payload).expect(200);
		await send(payload.trimEnd() + ' ').expect(400);
	});

	it('loads only the requested historical runtime after successive version edits', async () => {
		const em = app.get(MikroORM).em.fork();
		const source = await em.findOneOrFail(GameVersion, { publishedAt: { $ne: null } });
		const version = em.create(GameVersion, {
			game: source.game, publisherVersion: crypto.randomUUID(), runUrl: 'https://example.test/first/',
		});
		await em.flush();
		try {
			for (const name of ['second', 'third']) {
				await RequestContext.create(em, () => app.get(UpdateAdminGameVersionCommand).execute(
					source.game.id!, version.id!, { runUrl: 'https://example.test/' + name + '/' },
				));
			}
			const latest = await em.fork().findOneOrFail(GameVersion, { id: version.id });
			expect(latest.runtimeHistory).toBeUndefined();
			expect(latest.runUrl).toBe('https://example.test/third/');
			const repository = app.get(GameVersionRepository);
			const revision = (index: number) => RequestContext.create(em, () => repository.findRuntimeRevision(version.id!, index));
			expect(await revision(0)).toMatchObject({ runUrl: 'https://example.test/first/' });
			expect(await revision(1)).toMatchObject({ runUrl: 'https://example.test/second/' });
			expect(await revision(2)).toBeUndefined();
		} finally {
			await em.nativeDelete(GameVersion, { id: version.id });
		}
	});

	it('serializes competing listing edits and fulfills the original paid attempt only once', async () => {
		const em = app.get(MikroORM).em.fork();
		const source = await em.findOneOrFail(SectionGameListing, {
			designatedPayor: SectionGameListingDesignatedPayor.STUDENT, revisionOf: null,
			course: { $ne: null }, gameVersion: { runUrl: { $ne: null }, publishedAt: { $lte: new Date() } },
		}, { populate: ['section', 'course', 'gameVersion'] });
		const key = crypto.randomUUID();
		const section = em.create(Section, {
			institution: source.section.institution, name: 'Concurrent edits', code: key, slug: key,
			language: source.language, courseList: [source.course!], status: EducationCatalogStatus.ACTIVE,
		});
		const user = em.create(User, { email: key + '@test.invalid', status: UserStatus.ACTIVE });
		const price = Money.create({ currency: Currency.USD, minorUnitAmount: 1200 });
		const listing = em.create(SectionGameListing, {
			section, course: source.course, courseType: source.course!.courseType,
			gameVersion: source.gameVersion, language: source.language,
			designatedPayor: SectionGameListingDesignatedPayor.STUDENT, price, licenseDurationDays: 30,
			startAt: new Date(Date.now() - 60000), publishedAt: new Date(Date.now() - 60000),
			endAt: new Date(Date.now() + 86400000),
		});
		const attempt = em.create(GamePaymentAttempt, {
			user, sectionGameListing: listing, language: listing.language, courseType: listing.courseType,
			licenseDurationDays: 30, publicListingEndAtSnapshotted: false, price, status: GamePaymentAttemptStatus.PENDING,
		});
		await em.flush();

		try {
			const edit = (days: number) => RequestContext.create(em, () =>
				app.get(UpdateAdminSectionGameListingCommand).execute(listing.id!, { expectedRevision: 0, licenseDurationDays: days }),
			);
			const editList = await Promise.allSettled([edit(60), edit(90)]);
			expect(editList.filter((edit) => edit.status === 'fulfilled')).toHaveLength(1);
			expect(editList.find((edit) => edit.status === 'rejected')?.reason).toMatchObject({ status: 409 });

			const archived = await em.findOneOrFail(SectionGameListing, { revisionOf: listing.id });
			expect(archived.licenseDurationDays).toBe(30);
			const session = {
				id: 'cs_test_' + key, client_reference_id: user.id, amount_total: 1200, currency: 'usd',
				payment_status: 'paid', payment_intent: 'pi_test_' + key,
				metadata: { attemptId: attempt.id, userId: user.id, purchaseType: 'section', listingId: listing.id, sectionGameListingId: listing.id },
			} as unknown as Stripe.Checkout.Session;
			const fulfill = (source: 'webhook' | 'revalidation') => RequestContext.create(em, () =>
				app.get(FulfillGamePaymentCommand).execute(session, key, source),
			);
			expect(await Promise.all([fulfill('webhook'), fulfill('revalidation')])).toEqual(['fulfilled', 'fulfilled']);
			expect(await em.count(GameAcquisition, { paymentAttempt: attempt })).toBe(1);
			expect(await em.count(GameAcquisitionEvent, { providerReference: session.id })).toBe(1);
			expect(await em.count(GameLicense, { user })).toBe(1);
			const license = await em.findOneOrFail(GameLicense, { user });
			expect(license.sectionGameListing?.id).toBe(archived.id);
			expect(license.endAt.getTime() - license.startAt.getTime()).toBe(30 * 86400000);
			const billing = await RequestContext.create(em, () => app.get(GetUserPaymentAttemptListQuery).execute(
				user.id!, true, { offset: 1, limit: 1 }, attempt.id,
			));
			expect(billing).toMatchObject({
				totalItemCount: 1, attemptList: [], selectedAttempt: { id: attempt.id, status: 'fulfilled' },
			});
		} finally {
			await em.nativeDelete(GameAcquisitionEvent, { correlationId: key });
			await em.nativeDelete(GameAcquisition, { user });
			await em.nativeDelete(GameLicense, { user });
			await em.nativeDelete(GamePaymentAttempt, { user });
			await em.nativeDelete(Section, { id: section.id });
			await em.nativeDelete(User, { id: user.id });
		}
	});

	it('rejects oversized JSON before the login handler', async () => {
		await request(app.getHttpServer()).post('/api/v1/auth/login')
			.send({ email: 'oversize@test.invalid', password: 'a'.repeat(2 * 1024 * 1024) }).expect(413);
	});

	it('rolls back registration when the identity write fails', async () => {
		const email = `register-${crypto.randomUUID()}@test.invalid`;
		const em = app.get(MikroORM).em.fork();
		const save = jest.spyOn(app.get(AccountIdentityRepository), 'createLocalIdentity').mockRejectedValueOnce(new Error('identity write failed'));
		try {
			await expect(RequestContext.create(em, async () => app.get(RegisterUserCommand).execute(
				RegisterUserCommandData.create({ email, plainPassword: 'a-test-password' }),
			))).rejects.toThrow('identity write failed');
			expect(await em.count(User, { email })).toBe(0);
		} finally {
			save.mockRestore();
			await em.nativeDelete(User, { email });
		}
	});

	it('allows a single registration and email confirmation under contention', async () => {
		const email = `register-${crypto.randomUUID()}@test.invalid`;
		const em = app.get(MikroORM).em.fork();
		const postTwice = async (path: string, body: object) => {
			const responses = await Promise.all([1, 2].map(() => request(app.getHttpServer()).post(path).send(body)));
			return responses.map(({ status }) => status).sort();
		};
		try {
			expect(await postTwice('/api/v1/auth/register', { email, password: 'a-test-password' })).toEqual([201, 409]);
			const user = await em.findOneOrFail(User, { email });
			expect(await em.count(AccountIdentity, { user })).toBe(1);
			const token = AccountAuthToken.createTokenValue();
			em.persist(AccountAuthToken.create({
				user, type: AccountAuthTokenType.EMAIL_VERIFICATION,
				valueHash: hashAccountAuthToken(token), expiresAt: new Date(Date.now() + 60_000),
			}));
			await em.flush();
			expect(await postTwice('/api/v1/auth/email/confirmation', { token })).toEqual([200, 400]);
			expect((await em.refresh(user))?.status).toBe(UserStatus.ACTIVE);
		} finally {
			await em.nativeDelete(User, { email });
		}
	});

	it('preserves admin OpenAPI operation IDs after splitting the controllers', async () => {
		const response = await request(app.getHttpServer()).get('/api/v1/doc-json').expect(200);
		expect(response.body.paths['/api/v1/user/me/library/{licenseId}/launch'].post.responses['409']
			.content['application/json'].schema.required).toEqual(['code', 'agreement']);
		expect(response.body.paths['/api/v1/admin/sections'].get.operationId).toBe('admin_getSectionList');
		expect(response.body.paths['/api/v1/admin/games'].get.operationId).toBe('admin_getGameList');
		expect(response.body.paths['/api/v1/admin/billing/acquisitions'].get.operationId).toBe('admin_getAcquisitionList');
	});

	it('accepts a password reset token only once across concurrent requests', async () => {
		const em = app.get(MikroORM).em.fork();
		const email = `reset-${crypto.randomUUID()}@test.invalid`;
		const user = em.create(User, { email, status: UserStatus.ACTIVE });
		const identity = AccountIdentity.createLocalIdentity({
			email, user, passwordHash: await app.get(BCryptPasswordEncoder).encode('old-password'),
		});
		const tokenValue = AccountAuthToken.createTokenValue();
		const token = AccountAuthToken.create({
			expiresAt: new Date(Date.now() + 60_000),
			type: AccountAuthTokenType.PASSWORD_RESET,
			user,
			valueHash: hashAccountAuthToken(tokenValue),
		});
		em.persist([user, identity, token]);
		await em.flush();

		try {
			const priorSession = request.agent(app.getHttpServer());
			await priorSession.post('/api/v1/auth/login').send({ email, password: 'old-password' }).expect(200);
			const confirmationList = await Promise.all(['reset-password-1', 'reset-password-2'].map(async (password) => ({
				password,
				response: await request(app.getHttpServer())
					.post('/api/v1/auth/password/reset/confirmation')
					.send({ token: tokenValue, password }),
			})));
			expect(confirmationList.map(({ response }) => response.status).sort()).toEqual([200, 400]);
			await priorSession.get('/api/v1/user/me').expect(401);
			const successfulPassword = confirmationList.find(({ response }) => response.status === 200)!.password;
			const newSession = request.agent(app.getHttpServer());
			await newSession.post('/api/v1/auth/login').send({ email, password: successfulPassword }).expect(200);
			await newSession.get('/api/v1/user/me').expect(200);
		} finally {
			await em.nativeDelete(User, { id: user.id });
		}
	});

	it('keeps discovery and issuance aligned on listing cutoffs and runtime requirements', async () => {
		const em = app.get(MikroORM).em.fork();
		await em.begin();
		try {
			const id = '00000000-0000-4000-8000-000000000232';
			const check = async (state: string) => {
				em.clear();
				const listing = await em.findOneOrFail(SectionGameListing, { id }, { populate: ['gameVersion.game', 'customization'] });
				const [row] = await em.getConnection().execute<{ state: string }[]>(`
					SELECT ${listingAvailabilitySql('listing')} AS state FROM section_game_listing AS listing
					JOIN game_version AS "gameVersion" ON "gameVersion".id = listing.game_version_id
					JOIN game ON game.id = "gameVersion".game_id
					LEFT JOIN game_customization AS customization ON customization.id = listing.customization_id
					WHERE listing.id = ?
				`, [id], 'all', em.getTransactionContext());
				expect(row.state).toBe(state);
				expect(getListingAvailability(listing).state).toBe(state);
				return listing;
			};
			const listing = await check('live');
			await em.nativeUpdate(SectionGameListing, { id }, { licenseEndAt: new Date(Date.now() - 60_000), licenseDurationDays: null });
			await check('closed');
			await em.nativeUpdate(SectionGameListing, { id }, { licenseEndAt: null, licenseDurationDays: 120 });
			await em.getConnection().execute("UPDATE game_version SET supported_until = '2000-01-01' WHERE id = ?",
				[listing.gameVersion.id], 'all', em.getTransactionContext());
			await check('blocked');
			await em.getConnection().execute("UPDATE game_version SET supported_until = null, run_url = null WHERE id = ?",
				[listing.gameVersion.id], 'all', em.getTransactionContext());
			await check('blocked');
		} finally {
			await em.rollback();
		}
	});

	it('registers the acquisition event entity prototype', () => {
		const metadata = app.get(MikroORM).getMetadata().get(GameAcquisitionEvent);
		expect(metadata.class).toBe(GameAcquisitionEvent);
	});

	it('registers the game progress snapshot entity prototype', () => {
		const metadata = app.get(MikroORM).getMetadata().get(GameProgressSnapshot);
		expect(metadata.class).toBe(GameProgressSnapshot);
	});

	it('traces a game support ticket to its requester, acquisition, and issued license', async () => {
		const requester = request.agent(app.getHttpServer());
		const admin = request.agent(app.getHttpServer());
		const email = 'student2@scholark.com';
		await requester.post('/api/v1/auth/login').send({ email, password: 'password' }).expect(200);
		await admin.post('/api/v1/auth/login').send({ email: 'user1@scholark.com', password: 'password' }).expect(200);

		const em = app.get(MikroORM).em.fork();
		const acquisition = await em.findOneOrFail(GameAcquisition, { user: { email } }, {
			populate: ['user', 'license.gameVersion.game'],
		});
		const userId = acquisition.user.id!;
		const gameId = acquisition.license.gameVersion.game.id!;
		const subject = `Game access investigation ${Date.now()}`;
		const created = await requester.post('/api/v1/user/me/support-tickets').send({
			category: 'game_technical_support',
			gameVersionId: acquisition.license.gameVersion.id,
			message: 'Could you check my license?',
			subject,
		}).expect(201);
		const ticketId = created.body.id as string;
		try {
			const queue = () => admin.get('/api/v1/admin/support-tickets').query({ queue: 'needs-reply', q: subject }).expect(200);
			expect((await queue()).body.itemList).toEqual([expect.objectContaining({ id: ticketId })]);
			const ticket = await admin.get(`/api/v1/admin/support-tickets/${ticketId}`).expect(200);
			expect(ticket.body).toMatchObject({ gameId, requester: { id: userId, email } });
			const account = await admin.get(`/api/v1/admin/users/${userId}`).expect(200);
			expect(account.body).toMatchObject({ id: userId, email });
			const access = await admin.get('/api/v1/admin/billing/acquisitions').query({ userId, gameId }).expect(200);
			expect(access.body.acquisitionList).toEqual(expect.arrayContaining([expect.objectContaining({ id: acquisition.id })]));
			const detail = await admin.get(`/api/v1/admin/billing/acquisitions/${acquisition.id}`).expect(200);
			expect(detail.body).toMatchObject({
				gameId,
				userId,
				license: { id: acquisition.license.id, endAt: acquisition.license.endAt.toISOString() },
			});
			expect((await queue()).body.itemList).toEqual([expect.objectContaining({ id: ticketId })]);
		} finally {
			await em.nativeDelete(SupportMessage, { ticket: ticketId });
			await em.nativeDelete(SupportTicketEvent, { ticket: ticketId });
			await em.nativeDelete(SupportTicket, { id: ticketId });
		}
	});

	it('keeps requester replies private from Admin notes and reopens resolved tickets', async () => {
		const requesterAgent = request.agent(app.getHttpServer());
		const adminAgent = request.agent(app.getHttpServer());
		await requesterAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user2@scholark.com', password: 'password' })
			.expect(200);
		await adminAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const supportEntityManager = app.get(MikroORM).em.fork();
		let ticketId: string | undefined;
		try {
			const createResponse = await requesterAgent
				.post('/api/v1/user/me/support-tickets')
				.send({ category: 'general', message: 'Please help with my account.', subject: `E2E support ${Date.now()}` })
				.expect(201);
			ticketId = createResponse.body.id;
			expect(createResponse.body).toMatchObject({ category: 'general', status: 'open' });

			const listResponse = await adminAgent
				.get('/api/v1/admin/support-tickets')
				.query({ category: 'general' })
				.expect(200);
			expect(listResponse.body.itemList).toEqual(expect.arrayContaining([
				expect.objectContaining({ id: ticketId, urgency: 'normal' }),
			]));

			const urgencyResponse = await adminAgent
				.patch(`/api/v1/admin/support-tickets/${ticketId}/urgency`)
				.send({ urgency: 'high' })
				.expect(200);
			expect(urgencyResponse.body.urgency).toBe('high');

			const resolvedResponse = await adminAgent
				.patch(`/api/v1/admin/support-tickets/${ticketId}/status`)
				.send({ status: 'resolved' })
				.expect(200);
			expect(resolvedResponse.body.status).toBe('resolved');

			await adminAgent
				.post(`/api/v1/admin/support-tickets/${ticketId}/messages`)
				.send({ body: 'Review the account history.', visibility: 'private_note' })
				.expect(201);

			const requesterDetail = await requesterAgent
				.get(`/api/v1/user/me/support-tickets/${ticketId}`)
				.expect(200);
			expect(requesterDetail.body.status).toBe('resolved');
			expect(requesterDetail.body.messageList).toEqual([
				expect.objectContaining({ body: 'Please help with my account.', visibility: 'public' }),
			]);

			const requesterReply = await requesterAgent
				.post(`/api/v1/user/me/support-tickets/${ticketId}/messages`)
				.send({ body: 'I added the requested detail.' })
				.expect(201);
			expect(requesterReply.body.status).toBe('open');
			expect(requesterReply.body.messageList).toEqual(expect.arrayContaining([
				expect.objectContaining({ body: 'I added the requested detail.', visibility: 'public' }),
			]));
			expect(requesterReply.body.messageList).not.toEqual(expect.arrayContaining([
				expect.objectContaining({ visibility: 'private_note' }),
			]));

			const adminDetail = await adminAgent
				.get(`/api/v1/admin/support-tickets/${ticketId}`)
				.expect(200);
			expect(adminDetail.body).toMatchObject({ status: 'open', urgency: 'high' });
			expect(adminDetail.body.messageList).toEqual(expect.arrayContaining([
				expect.objectContaining({ body: 'Review the account history.', visibility: 'private_note' }),
			]));
			expect(adminDetail.body.eventList).toEqual(expect.arrayContaining([
				expect.objectContaining({ eventType: 'urgency_changed', newValue: 'high' }),
			]));
		} finally {
			if (ticketId) {
				await supportEntityManager.nativeDelete(SupportMessage, { ticket: ticketId });
				await supportEntityManager.nativeDelete(SupportTicketEvent, { ticket: ticketId });
				await supportEntityManager.nativeDelete(SupportTicket, { id: ticketId });
			}
		}
	});

	it('stores progress from an authenticated game session and returns it in the library', async () => {
		const userAgent = request.agent(app.getHttpServer());
		await userAgent
			.post('/api/v1/auth/login')
			.send({ email: 'student2@scholark.com', password: 'password' })
			.expect(200);

		const entityManager = app.get(MikroORM).em.fork();
		const user = await entityManager.findOne(User, { email: 'student2@scholark.com' });
		const now = new Date();
		const license = await entityManager.findOne(
			GameLicense,
			{
				sectionGameListing: '00000000-0000-4000-8000-000000000233',
				endAt: { $gt: now },
				startAt: { $lte: now },
				user: user!,
			},
			{ populate: ['gameVersion'] },
		);
		expect(license).toBeTruthy();
		expect(license!.gameVersion.isPublished()).toBe(true);

		const gameAgent = request.agent(app.getHttpServer());
		try {
			const launchResponse = await userAgent
				.post(`/api/v1/user/me/library/${license!.id}/launch`)
				.expect(201);
			await gameAgent
				.post('/api/v1/game/launch/exchange')
				.send({ launchTicket: launchResponse.body.launchTicket })
				.expect(303);

			const progressData = {
				schemaVersion: 1,
				summary: { completionPercent: 54, playTimeSeconds: 32_394, sessionCount: 26 },
				sectionList: [
					{ sectionIndex: '0', metrics: { points: 54 }, completionPercent: 60 },
				],
			};
			const progressResponse = await gameAgent
				.put('/api/v1/game/progress')
				.set('Origin', process.env.GAME_PROXY_PUBLIC_ORIGIN?.trim()
					? new URL(process.env.GAME_PROXY_PUBLIC_ORIGIN).origin
					: `http://localhost:${process.env.PORT ?? '3001'}`)
				.send(progressData);
			if (progressResponse.status !== 200) {
				throw new Error(`Progress upload failed: ${JSON.stringify(progressResponse.body)}`);
			}

			const libraryResponse = await userAgent.get('/api/v1/user/me/library').expect(200);
			const libraryItem = libraryResponse.body.itemList.find((item: { id: string }) => item.id === license!.id);
			expect(libraryItem.gameVersion.progressStructure).toMatchObject({
				schemaVersion: 1,
				sectionList: [{ sectionIndex: '0', label: 'Game progress' }],
			});
			expect(libraryItem.progress).toMatchObject({
				schemaVersion: 1,
				summary: { completionPercent: 54 },
				sectionList: progressData.sectionList,
			});
		} finally {
			await entityManager.nativeDelete(GameProgressSnapshot, { gameLicense: license! });
		}
	});

	it('shows mapped progress and a calculated live grade before the assignment closes', async () => {
		const userAgent = request.agent(app.getHttpServer());
		await userAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const libraryResponse = await userAgent.get('/api/v1/user/me/library').expect(200);
		const libraryItem = libraryResponse.body.itemList.find(
			(item: { id: string }) => item.id === '00000000-0000-4000-8000-000000000341',
		);

		expect(libraryItem.progress.sectionList).toHaveLength(4);
		expect(libraryItem.gameVersion.progressStructure).toMatchObject({
			schemaVersion: 1,
			sectionList: expect.arrayContaining([
				expect.objectContaining({ sectionIndex: '0', label: 'Level 1' }),
			]),
		});
		expect(libraryItem.gradeResult).toMatchObject({
			isFinal: false,
			content: { gradingProgress: 'fully_graded', scoreGiven: 85, scoreMaximum: 100 },
		});
	});

	it('searches billing records by game title', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const acquisitionResponse = await agent
			.get('/api/v1/admin/billing/acquisitions')
			.query({ q: 'Econland' })
			.expect(200);
		expect(acquisitionResponse.body.acquisitionList).toEqual(
			expect.arrayContaining([expect.objectContaining({ gameTitle: 'Econland' })]),
		);

		const paymentAttemptResponse = await agent
			.get('/api/v1/admin/billing/payment-attempts')
			.query({ q: 'Econland' })
			.expect(200);
		expect(paymentAttemptResponse.body).toHaveProperty('paymentAttemptList');

		const licenseResponse = await agent
			.get('/api/v1/admin/billing/licenses')
			.query({ q: 'Econland' })
			.expect(200);
		expect(licenseResponse.body.licenseList).toEqual(
			expect.arrayContaining([expect.objectContaining({ gameTitle: 'Econland' })]),
		);
	});

	it('reports paid acquisitions and institution license consumption', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);
		const entityManager = app.get(MikroORM).em.fork();
		const user = await entityManager.findOne(User, { email: 'user1@scholark.com' });
		const baseLicense = await entityManager.findOne(GameLicense, { user: user! }, { populate: ['gameVersion.game'] });
		const sectionGameListing = await entityManager.findOne(SectionGameListing, {
			designatedPayor: SectionGameListingDesignatedPayor.INSTITUTION,
		});
		expect(user).toBeDefined();
		expect(baseLicense).toBeDefined();
		expect(sectionGameListing).toBeDefined();

		const now = new Date();
		const rawCode = `REPORT-E2E-${Date.now()}`;
		const acquisitionCode = entityManager.create(AcquisitionCode, {
			codeDigest: digestAcquisitionCode(rawCode),
			codeSuffix: getAcquisitionCodeSuffix(rawCode),
			sectionGameListing: sectionGameListing!,
			expiresAt: new Date(now.getTime() + 86_400_000),
		});
		const codeRedemption = entityManager.create(AcquisitionCodeRedemption, {
			acquisitionCode,
			redeemedAt: now,
			redeemedBy: user!,
		});
		const paidLicense = entityManager.create(GameLicense, {
			courseType: baseLicense!.courseType,
			endAt: new Date(now.getTime() + 86_400_000),
			gameVersion: baseLicense!.gameVersion,
			language: baseLicense!.language,
			startAt: new Date(now.getTime() - 86_400_000),
			user: user!,
		});
		const institutionLicense = entityManager.create(GameLicense, {
			sectionGameListing: sectionGameListing!,
			courseType: sectionGameListing!.courseType,
			customization: sectionGameListing!.customization,
			endAt: new Date(now.getTime() + 86_400_000),
			gameVersion: sectionGameListing!.gameVersion,
			language: sectionGameListing!.language,
			startAt: new Date(now.getTime() - 86_400_000),
			user: user!,
		});
		const paidAcquisition = entityManager.create(GameAcquisition, {
			license: paidLicense,
			mechanism: GameAcquisitionMechanism.USER_PAID,
			price: Money.create({ currency: Currency.USD, minorUnitAmount: 4_900 }),
			user: user!,
		});
		const institutionAcquisition = entityManager.create(GameAcquisition, {
			sectionGameListing: sectionGameListing!,
			codeRedemption,
			license: institutionLicense,
			mechanism: GameAcquisitionMechanism.INSTITUTION_FUNDED,
			price: Money.create({ currency: Currency.USD, minorUnitAmount: 0 }),
			user: user!,
		});

		try {
			entityManager.persist([acquisitionCode, codeRedemption, paidLicense, institutionLicense, paidAcquisition, institutionAcquisition]);
			await entityManager.flush();

			const from = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
			const to = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);

			const response = await agent
				.get('/api/v1/admin/billing/acquisition-report')
				.query({ from, to })
				.expect(200);
			const publisherRow = response.body.publisherReportList.find((item: { gameId: string }) => item.gameId === baseLicense!.gameVersion.game.id);
			const institutionRow = response.body.institutionReportList.find((item: { listingId: string }) => item.listingId === sectionGameListing!.id);

			expect(publisherRow).toMatchObject({
				currency: 'USD',
				gameTitle: baseLicense!.gameVersion.game.title,
				paidAcquisitionCount: expect.any(Number),
				paidSalesMinorUnitAmount: expect.any(Number),
			});
			expect(publisherRow.paidAcquisitionCount).toBeGreaterThanOrEqual(1);
			expect(publisherRow.paidSalesMinorUnitAmount).toBeGreaterThanOrEqual(4_900);
			expect(institutionRow).toMatchObject({
				activeLicenseCount: expect.any(Number),
				codeIssuedCount: expect.any(Number),
				codeRedemptionCount: expect.any(Number),
				institutionFundedLicenseCount: expect.any(Number),
				uniqueCodeRedeemerCount: expect.any(Number),
				uniqueLicenseeCount: expect.any(Number),
			});
			expect(institutionRow.codeIssuedCount).toBeGreaterThanOrEqual(1);
			expect(institutionRow.codeRedemptionCount).toBeGreaterThanOrEqual(1);
			expect(institutionRow.institutionFundedLicenseCount).toBeGreaterThanOrEqual(1);
			expect(institutionRow.activeLicenseCount).toBeGreaterThanOrEqual(1);
			expect(institutionRow.uniqueCodeRedeemerCount).toBeGreaterThanOrEqual(1);
			expect(institutionRow.uniqueLicenseeCount).toBeGreaterThanOrEqual(1);
		} finally {
			const acquisitionIdList = [paidAcquisition.id, institutionAcquisition.id].filter(
				(id): id is string => id !== undefined,
			);
			if (acquisitionIdList.length > 0) {
				await entityManager.nativeDelete(GameAcquisition, { id: { $in: acquisitionIdList } });
			}
			if (codeRedemption.id) {
				await entityManager.nativeDelete(AcquisitionCodeRedemption, { id: codeRedemption.id });
			}
			if (acquisitionCode.id) {
				await entityManager.nativeDelete(AcquisitionCode, { id: acquisitionCode.id });
			}
			const licenseIdList = [paidLicense.id, institutionLicense.id].filter(
				(id): id is string => id !== undefined,
			);
			if (licenseIdList.length > 0) {
				await entityManager.nativeDelete(GameLicense, { id: { $in: licenseIdList } });
			}
		}
	});

	it('lists acquisition codes with their redeemer details', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const entityManager = app.get(MikroORM).em.fork();
		const sectionGameListing = await entityManager.findOne(SectionGameListing, {
			designatedPayor: SectionGameListingDesignatedPayor.INSTITUTION,
		});
		const user = await entityManager.findOne(User, { email: 'user1@scholark.com' });
		expect(sectionGameListing).toBeDefined();
		expect(user).toBeDefined();
		const rawCode = `E2E-${Date.now()}`;
		const code = entityManager.create(AcquisitionCode, {
			codeDigest: digestAcquisitionCode(rawCode),
			codeSuffix: getAcquisitionCodeSuffix(rawCode),
			sectionGameListing: sectionGameListing!,
			expiresAt: new Date(Date.now() + 60_000),
		});
		const redemption = entityManager.create(AcquisitionCodeRedemption, {
			acquisitionCode: code,
			redeemedBy: user!,
		});

		try {
			entityManager.persist([code, redemption]);
			await entityManager.flush();
			const response = await agent
				.get('/api/v1/admin/billing/acquisition-codes')
				.query({ limit: 10, offset: 0, q: rawCode })
				.expect(200);

			expect(response.body.acquisitionCodeList).toEqual([
				expect.objectContaining({
					code: `Code ending in ${getAcquisitionCodeSuffix(rawCode)}`,
					fullCodeAvailable: false,
					gameTitle: expect.any(String),
					sectionName: expect.any(String),
					institutionName: expect.any(String),
					redemptionList: [expect.objectContaining({ userEmail: user!.email })],
				}),
			]);
			expect(JSON.stringify(response.body)).not.toContain(rawCode);
		} finally {
			if (code.id) {
				await entityManager.nativeDelete(AcquisitionCodeRedemption, { acquisitionCode: code.id });
				await entityManager.nativeDelete(AcquisitionCode, { id: code.id });
			}
		}
	});

	it('searches admin users by name', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const response = await agent
			.get('/api/v1/admin/users')
			.query({ q: 'Avery' })
			.expect(200);

		expect(response.body.userList).toEqual(
			expect.arrayContaining([expect.objectContaining({ firstName: 'Avery' })]),
		);
	});

	it('creates, updates, deactivates, and reactivates an institution', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const slug = `e2e-institution-${Date.now()}`;
		let institutionId: string | undefined;
		try {
			const createResponse = await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'E2E Institution', slug, summary: 'Test record' })
				.expect(201);
			institutionId = createResponse.body.institution.id;
			expect(createResponse.body.institution.status).toBe('active');

			await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'Duplicate Institution', slug })
				.expect(409);

			const entityManager = app.get(MikroORM).em.fork();
			await entityManager.getConnection().execute(
				"INSERT INTO course (institution_id, name, code, slug, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', now(), now())",
				[institutionId, 'E2E Course', 'E2E', `${slug}-course`],
			);

			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'inactive' })
				.expect(409);
			await entityManager.getConnection().execute('DELETE FROM course WHERE institution_id = ?', [institutionId]);

			const updateResponse = await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ name: 'Updated E2E Institution', websiteUrl: 'https://example.edu' })
				.expect(200);
			expect(updateResponse.body.institution.name).toBe('Updated E2E Institution');

			const deactivateResponse = await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'inactive' })
				.expect(200);
			expect(deactivateResponse.body.institution.status).toBe('inactive');

			const reactivateResponse = await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'active' })
				.expect(200);
			expect(reactivateResponse.body.institution.status).toBe('active');
		} finally {
			if (institutionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM course WHERE institution_id = ?', [institutionId]);
				await app.get(MikroORM).em.nativeDelete(Institution, { id: institutionId });
			}
		}
	});

	it('creates and updates courses while enforcing institution status', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const institutionSlug = `e2e-course-institution-${suffix}`;
		const courseSlug = `e2e-course-${suffix}`;
		let institutionId: string | undefined;
		try {
			const institutionResponse = await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'E2E Course Institution', slug: institutionSlug })
				.expect(201);
			institutionId = institutionResponse.body.institution.id;

			const createResponse = await agent
				.post('/api/v1/admin/courses')
				.send({ code: 'E2E-COURSE', institutionId, name: 'E2E Course', slug: courseSlug })
				.expect(201);
			const courseId = createResponse.body.course.id;
			expect(createResponse.body.course.status).toBe('active');

			await agent
				.post('/api/v1/admin/courses')
				.send({ code: 'E2E-OTHER', institutionId, name: 'Duplicate Course', slug: courseSlug })
				.expect(409);

			const updateResponse = await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ name: 'Updated E2E Course', summary: 'Updated through admin' })
				.expect(200);
			expect(updateResponse.body.course.name).toBe('Updated E2E Course');

			await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ status: 'inactive' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'inactive' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ status: 'active' })
				.expect(409);

			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'active' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ status: 'active' })
				.expect(200);
		} finally {
			if (institutionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM course WHERE institution_id = ?', [institutionId]);
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM institution WHERE id = ?', [institutionId]);
			}
		}
	});

	it('creates and updates sections with course associations and status guards', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const institutionSlug = `e2e-section-institution-${suffix}`;
		const courseSlug = `e2e-section-course-${suffix}`;
		const sectionSlug = `e2e-section-${suffix}`;
		let institutionId: string | undefined;
		try {
			const institutionResponse = await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'E2E Section Institution', slug: institutionSlug })
				.expect(201);
			institutionId = institutionResponse.body.institution.id;

			const courseResponse = await agent
				.post('/api/v1/admin/courses')
				.send({ code: 'E2E-CLASS-COURSE', courseType: 'game-based', institutionId, name: 'E2E Section Course', slug: courseSlug })
				.expect(201);
			const courseId = courseResponse.body.course.id;

			await agent
				.post('/api/v1/admin/sections')
				.send({ code: 'E2E-NO-COURSE', institutionId, language: 'en', name: 'Section without course', slug: `${sectionSlug}-unlinked` })
				.expect(400);

			const createResponse = await agent
				.post('/api/v1/admin/sections')
				.send({ code: 'E2E-SECTION', courseIdList: [courseId], institutionId, language: 'en', name: 'E2E Section', slug: sectionSlug })
				.expect(201);
			const sectionId = createResponse.body.section.id;
			expect(createResponse.body.section.language).toBe('en');
			expect(createResponse.body.section.courseList).toEqual(
				expect.arrayContaining([expect.objectContaining({ id: courseId, courseType: 'game-based' })]),
			);

			await agent
				.post('/api/v1/admin/sections')
				.send({ code: 'E2E-OTHER-CLASS', courseIdList: [courseId], institutionId, language: 'en', name: 'Duplicate Section', slug: sectionSlug })
				.expect(409);

			await agent.patch(`/api/v1/admin/courses/${courseId}`).send({ courseType: 'standard' }).expect(200);
			await agent.patch(`/api/v1/admin/courses/${courseId}`).send({ status: 'inactive' }).expect(409);
			await agent.patch(`/api/v1/admin/sections/${sectionId}`).send({ name: null }).expect(400);

			await agent.patch(`/api/v1/admin/sections/${sectionId}`)
				.send({ courseIdList: [] })
				.expect(400);

			const updateResponse = await agent
				.patch(`/api/v1/admin/sections/${sectionId}`)
				.send({ courseIdList: [courseId], instructorIdList: [], language: 'es', name: 'Updated E2E Section', taxonomyTermIdList: [] })
				.expect(200);
			expect(updateResponse.body.section.name).toBe('Updated E2E Section');
			expect(updateResponse.body.section.language).toBe('es');
			expect(updateResponse.body.section.courseList).toEqual(
				expect.arrayContaining([expect.objectContaining({ id: courseId, courseType: 'standard' })]),
			);

			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'inactive' })
				.expect(409);
			await agent
				.patch(`/api/v1/admin/sections/${sectionId}`)
				.send({ status: 'inactive' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ status: 'inactive' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'inactive' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/sections/${sectionId}`)
				.send({ status: 'active' })
				.expect(409);

			await agent
				.patch(`/api/v1/admin/institutions/${institutionId}`)
				.send({ status: 'active' })
				.expect(200);
			await agent.patch(`/api/v1/admin/sections/${sectionId}`).send({ status: 'active' }).expect(409);
			await agent
				.patch(`/api/v1/admin/courses/${courseId}`)
				.send({ status: 'active' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/sections/${sectionId}`)
				.send({ status: 'active' })
				.expect(200);
		} finally {
			if (institutionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM section WHERE institution_id = ?', [institutionId]);
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM course WHERE institution_id = ?', [institutionId]);
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM institution WHERE id = ?', [institutionId]);
			}
		}
	});

	it('searches taxonomy terms by label or slug', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const response = await agent
			.get('/api/v1/admin/taxonomy')
			.query({ q: 'humanities' })
			.expect(200);

		expect(response.body.taxonomyTermList).toEqual(
			expect.arrayContaining([expect.objectContaining({ slug: 'humanities' })]),
		);
	});

	it('creates and updates taxonomy terms with type-scoped slug uniqueness', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const slug = `e2e-taxonomy-${suffix}`;
		let taxonomyTermId: string | undefined;
		try {
			const createResponse = await agent
				.post('/api/v1/admin/taxonomy')
				.send({ label: 'E2E taxonomy term', slug, type: 'theme' })
				.expect(201);
			taxonomyTermId = createResponse.body.taxonomyTerm.id;
			expect(createResponse.body.taxonomyTerm).toMatchObject({ label: 'E2E taxonomy term', slug, type: 'theme' });

			await agent
				.post('/api/v1/admin/taxonomy')
				.send({ label: 'Duplicate taxonomy term', slug, type: 'theme' })
				.expect(409);

			const updateResponse = await agent
				.patch(`/api/v1/admin/taxonomy/${taxonomyTermId}`)
				.send({ label: 'Updated E2E taxonomy term', slug: `${slug}-updated` })
				.expect(200);
			expect(updateResponse.body.taxonomyTerm).toMatchObject({ label: 'Updated E2E taxonomy term', slug: `${slug}-updated`, type: 'theme' });
		} finally {
			if (taxonomyTermId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM taxonomy_term WHERE id = ?', [taxonomyTermId]);
			}
		}
	});

	it('creates and updates publishers with unique slugs and optional websites', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const slug = `e2e-publisher-${suffix}`;
		let publisherId: string | undefined;
		try {
			const createResponse = await agent
				.post('/api/v1/admin/publishers')
				.send({ name: 'E2E Publisher', slug, websiteUrl: 'https://example.com' })
				.expect(201);
			publisherId = createResponse.body.publisher.id;
			expect(createResponse.body.publisher).toMatchObject({ name: 'E2E Publisher', slug, websiteUrl: 'https://example.com' });
			expect(createResponse.body.publisher.gameList).toHaveLength(0);

			await agent
				.post('/api/v1/admin/publishers')
				.send({ name: 'Duplicate Publisher', slug })
				.expect(409);

			const updateResponse = await agent
				.patch(`/api/v1/admin/publishers/${publisherId}`)
				.send({ name: 'Updated E2E Publisher', slug: `${slug}-updated`, websiteUrl: '' })
				.expect(200);
			expect(updateResponse.body.publisher).toMatchObject({ name: 'Updated E2E Publisher', slug: `${slug}-updated` });
			expect(updateResponse.body.publisher.websiteUrl).toBeUndefined();
		} finally {
			if (publisherId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM publisher WHERE id = ?', [publisherId]);
			}
		}
	});

	it('creates and updates games with required publisher ownership', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const publisherSlug = `e2e-game-publisher-${suffix}`;
		const gameSlug = `e2e-game-${suffix}`;
		const institutionSlug = `e2e-listing-institution-${suffix}`;
		const sectionSlug = `e2e-listing-section-${suffix}`;
		let publisherId: string | undefined;
		let gameId: string | undefined;
		let gameVersionId: string | undefined;
		let publicListingId: string | undefined;
		let institutionId: string | undefined;
		let sectionId: string | undefined;
		let sectionGameListingId: string | undefined;
		let replacementSectionGameListingId: string | undefined;
		try {
			const publisherResponse = await agent
				.post('/api/v1/admin/publishers')
				.send({ name: 'E2E Game Publisher', slug: publisherSlug })
				.expect(201);
			publisherId = publisherResponse.body.publisher.id;

			const institutionResponse = await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'E2E Listing Institution', slug: institutionSlug })
				.expect(201);
			institutionId = institutionResponse.body.institution.id;
			const courseResponse = await agent.post('/api/v1/admin/courses')
				.send({ code: 'E2E-LISTING-COURSE', courseType: 'game-based', institutionId, name: 'Listing Course', slug: `${sectionSlug}-course` })
				.expect(201);
			const courseId = courseResponse.body.course.id;
			const sectionResponse = await agent
				.post('/api/v1/admin/sections')
				.send({ code: 'E2E-LISTING', courseIdList: [courseId], institutionId, language: 'en', name: 'E2E Listing Section', slug: sectionSlug })
				.expect(201);
			sectionId = sectionResponse.body.section.id;

			const createResponse = await agent
				.post('/api/v1/admin/games')
				.send({ description: 'Game description', featured: true, publisherId, slug: gameSlug, summary: 'Game summary', title: 'E2E Game' })
				.expect(201);
			gameId = createResponse.body.game.id;
			expect(createResponse.body.game).toMatchObject({
				description: 'Game description',
				featured: true,
				publisher: expect.objectContaining({ id: publisherId }),
				slug: gameSlug,
				summary: 'Game summary',
				title: 'E2E Game',
				versionList: [],
			});

			await agent
				.post('/api/v1/admin/games')
				.send({ publisherId, slug: gameSlug, title: 'Duplicate E2E Game' })
				.expect(409);

			const updateResponse = await agent
				.patch(`/api/v1/admin/games/${gameId}`)
				.send({ description: '', featured: false, slug: `${gameSlug}-updated`, title: 'Updated E2E Game' })
				.expect(200);
			expect(updateResponse.body.game).toMatchObject({
				featured: false,
				slug: `${gameSlug}-updated`,
				title: 'Updated E2E Game',
			});
			expect(updateResponse.body.game.description).toBeUndefined();

			const gameVersionInput = {
				description: 'Version description',
				publisherVersion: '1.0.0-e2e',
				runUrl: 'https://example.com/e2e',
			};
			const gameVersionResponse = await agent
				.post(`/api/v1/admin/games/${gameId}/versions`)
				.send(gameVersionInput)
				.expect(201);
			const gameVersion = gameVersionResponse.body.game.versionList[0];
			gameVersionId = gameVersion.id as string;
			expect(gameVersion).toMatchObject({ description: 'Version description', publisherVersion: '1.0.0-e2e', runUrl: 'https://example.com/e2e' });
			expect(gameVersion.publicListingList).toEqual([]);
			await agent
				.patch(`/api/v1/admin/games/${gameId}/versions/${gameVersionId}`)
				.send({ description: 'Updated version description', publishedAt: '2000-01-01T00:00:00.000Z' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/games/${gameId}/versions/${gameVersionId}`)
				.send({ description: 'Published version edit', runUrl: 'https://example.com/e2e-updated' })
				.expect(200)
				.expect(({ body }) => {
					expect(body.game.versionList[0]).toMatchObject({ description: 'Published version edit', runUrl: 'https://example.com/e2e-updated' });
				});
			await agent
				.post(`/api/v1/admin/games/${gameId}/versions`)
				.send(gameVersionInput)
				.expect(409);

			await agent
				.post(`/api/v1/admin/games/${gameId}/public-listings`)
				.send({
					available: true,
					gameVersionId,
					priceGroupList: [{ languageList: ['en', 'es'], price: { currency: 'USD', minorUnitAmount: 1800 } }],
				})
				.expect(201);
			const listingListResponse = await agent
				.get('/api/v1/admin/game-listings?type=public&limit=10&offset=0&q=E2E Game')
				.expect(200);
			publicListingId = listingListResponse.body.listingList[0].id as string;
			const publicListingUpdateResponse = await agent
				.patch(`/api/v1/admin/games/${gameId}/public-listings/${publicListingId}`)
				.send({
					available: false,
					priceGroupList: [{ languageList: ['en', 'es'], price: { currency: 'USD', minorUnitAmount: 1999 } }],
				})
				.expect(200);
			const publicListing = publicListingUpdateResponse.body.game.versionList[0].publicListingList[0];
			expect(publicListing).toMatchObject({
				available: false,
				priceGroupList: [{ languageList: ['en', 'es'], price: { currency: 'USD', minorUnitAmount: 1999 } }],
			});
			expect(publicListing.publishedAt).toBeUndefined();
			await agent
				.patch(`/api/v1/admin/games/${gameId}/public-listings/${publicListingId}`)
				.send({ publishedAt: '2000-01-01T00:00:00.000Z' })
				.expect(200);
			const closeAt = '2099-01-01T00:00:00.000Z';
			await agent
				.patch(`/api/v1/admin/games/${gameId}/public-listings/${publicListingId}`)
				.send({ endAt: closeAt })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/games/${gameId}/public-listings/${publicListingId}`)
				.send({ available: true, priceGroupList: [{ languageList: ['nl-NL'], price: { currency: 'USD', minorUnitAmount: 2100 } }] })
				.expect(200)
				.expect(({ body }) => {
					expect(body.game.versionList[0].publicListingList).toEqual([
						expect.objectContaining({ id: publicListingId, available: true, priceGroupList: [expect.objectContaining({ languageList: ['nl-NL'] })] }),
					]);
				});
			await agent
				.post(`/api/v1/admin/games/${gameId}/public-listings`)
				.send({
					available: true,
					gameVersionId,
					priceGroupList: [{ languageList: ['en'], price: { currency: 'USD', minorUnitAmount: 500 } }],
					startAt: '2000-01-01T00:00:00.000Z',
				})
				.expect(409);

			const scenarioTime = Date.now();
			const listingDate = (days: number) => new Date(scenarioTime + days * 86_400_000).toISOString();
			const listingInput = {
				sectionId,
				designatedPayor: 'student',
				endAt: listingDate(30),
				gameVersionId,
				includedLicenseQuantity: 5,
				licenseDurationDays: 90,
				price: { currency: 'USD', minorUnitAmount: 1200 },
				startAt: listingDate(-30),
			};
			const listingResponse = await agent
				.post('/api/v1/admin/section-game-listings')
				.send(listingInput)
				.expect(201);
			sectionGameListingId = listingResponse.body.sectionGameListing.id;
			expect(listingResponse.body.sectionGameListing).toMatchObject({
				sectionId,
				courseId,
				courseType: 'game-based',
				designatedPayor: 'student',
				gameVersionId,
				includedLicenseQuantity: 5,
				licenseDurationDays: 90,
				language: 'en',
				price: { currency: 'USD', minorUnitAmount: 1200 },
				startAt: listingInput.startAt,
				endAt: listingInput.endAt,
			});
			const listingPath = `/api/v1/admin/section-game-listings/${sectionGameListingId}`;
			const institutionTerms = {
				designatedPayor: 'institution',
				price: null,
				includedLicenseQuantity: 5,
				includedLicensePrice: { currency: 'USD', minorUnitAmount: 6000 },
				additionalLicensePrice: { currency: 'USD', minorUnitAmount: 1500 },
			};
			await agent.patch(listingPath)
				.send({ designatedPayor: 'institution', price: null })
				.expect(400);
			await agent.patch(listingPath).send(institutionTerms).expect(200);
			const institutionListing = await agent.get(listingPath).expect(200);
			expect(institutionListing.body.sectionGameListing).toMatchObject({
				designatedPayor: 'institution',
				includedLicenseQuantity: institutionTerms.includedLicenseQuantity,
				includedLicensePrice: institutionTerms.includedLicensePrice,
				additionalLicensePrice: institutionTerms.additionalLicensePrice,
			});
			expect(institutionListing.body.sectionGameListing.price ?? null).toBeNull();
			await agent.patch(listingPath).send({
				designatedPayor: 'student',
				price: listingInput.price,
				includedLicenseQuantity: null,
				includedLicensePrice: null,
				additionalLicensePrice: null,
			}).expect(200);
			const studentListing = await agent.get(listingPath).expect(200);
			expect(studentListing.body.sectionGameListing.price).toEqual(listingInput.price);
			expect(studentListing.body.sectionGameListing.includedLicensePrice ?? null).toBeNull();
			expect(studentListing.body.sectionGameListing.additionalLicensePrice ?? null).toBeNull();
			await agent
				.patch(`/api/v1/admin/section-game-listings/${sectionGameListingId}`)
				.send({ endAt: listingDate(45) })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/section-game-listings/${sectionGameListingId}`)
				.send({ publishedAt: '2000-01-01T00:00:00.000Z' })
				.expect(200);
			await agent
				.patch(`/api/v1/admin/section-game-listings/${sectionGameListingId}`)
				.send({ endAt: listingDate(60) })
				.expect(200)
				.expect(({ body }) => {
					expect(body.sectionGameListing).toMatchObject({ id: sectionGameListingId, endAt: listingDate(60) });
				});
			const replacementResponse = await agent
				.post('/api/v1/admin/section-game-listings')
				.send({ ...listingInput, endAt: listingDate(90), publishedAt: '2000-01-01T00:00:00.000Z', startAt: listingDate(60) })
				.expect(201);
			replacementSectionGameListingId = replacementResponse.body.sectionGameListing.id;
			expect(replacementSectionGameListingId).not.toBe(sectionGameListingId);
			await agent
				.post('/api/v1/admin/section-game-listings')
				.send({ ...listingInput, endAt: listingInput.startAt })
				.expect(400);
			await agent
				.post(`/api/v1/admin/games/${publisherId}/public-listings`)
				.send({ available: true, gameVersionId, priceGroupList: [{ languageList: ['en'], price: { currency: 'USD', minorUnitAmount: 500 } }] })
				.expect(404);
		} finally {
			if (sectionGameListingId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM section_game_listing WHERE id = ?', [sectionGameListingId]);
			}
			if (replacementSectionGameListingId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM section_game_listing WHERE id = ?', [replacementSectionGameListingId]);
			}
			if (publicListingId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM public_game_listing WHERE id = ? OR revision_of = ?', [publicListingId, publicListingId]);
			}
			if (gameId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM game WHERE id = ?', [gameId]);
			}
			if (publisherId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM publisher WHERE id = ?', [publisherId]);
			}
			if (sectionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM section WHERE id = ?', [sectionId]);
			}
			if (institutionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM institution WHERE id = ?', [institutionId]);
			}
		}
	});

	it('creates and updates instructors with institution and section memberships', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const institutionSlug = `e2e-instructor-institution-${suffix}`;
		const sectionSlug = `e2e-instructor-section-${suffix}`;
		const instructorSlug = `e2e-instructor-${suffix}`;
		let institutionId: string | undefined;
		let sectionId: string | undefined;
		let instructorId: string | undefined;
		try {
			const institutionResponse = await agent
				.post('/api/v1/admin/institutions')
				.send({ name: 'E2E Instructor Institution', slug: institutionSlug })
				.expect(201);
			institutionId = institutionResponse.body.institution.id;

			const courseResponse = await agent.post('/api/v1/admin/courses')
				.send({ code: 'E2E-INSTRUCTOR-COURSE', institutionId, name: 'Instructor Course', slug: `${sectionSlug}-course` })
				.expect(201);
			const courseId = courseResponse.body.course.id;

			const sectionResponse = await agent
				.post('/api/v1/admin/sections')
				.send({ code: 'E2E-INSTRUCTOR', courseIdList: [courseId], institutionId, language: 'en', name: 'E2E Instructor Section', slug: sectionSlug })
				.expect(201);
			sectionId = sectionResponse.body.section.id;

			const createResponse = await agent
				.post('/api/v1/admin/instructors')
				.send({
					sectionIdList: [sectionId],
					institutionIdList: [institutionId],
					name: 'E2E Instructor',
					slug: instructorSlug,
				})
				.expect(201);
			instructorId = createResponse.body.instructor.id;
			expect(createResponse.body.instructor.institutionList).toEqual(
				expect.arrayContaining([expect.objectContaining({ id: institutionId })]),
			);
			expect(createResponse.body.instructor.sectionList).toEqual(
				expect.arrayContaining([expect.objectContaining({ id: sectionId })]),
			);
			const unlinkedInstructorListResponse = await agent
				.get('/api/v1/admin/instructors')
				.query({ q: instructorSlug })
				.expect(200);
			expect(unlinkedInstructorListResponse.body.instructorList).toEqual([
				expect.objectContaining({ hasAccount: false, id: instructorId }),
			]);

			await agent
				.post('/api/v1/admin/instructors')
				.send({ name: 'Duplicate Instructor', slug: instructorSlug })
				.expect(409);

			const updateResponse = await agent
				.patch(`/api/v1/admin/instructors/${instructorId}`)
				.send({ sectionIdList: [], institutionIdList: [], name: 'Updated E2E Instructor' })
				.expect(200);
			expect(updateResponse.body.instructor.name).toBe('Updated E2E Instructor');
			expect(updateResponse.body.instructor.institutionList).toHaveLength(0);
			expect(updateResponse.body.instructor.sectionList).toHaveLength(0);
		} finally {
			if (sectionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM section WHERE id = ?', [sectionId]);
			}
			if (institutionId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM institution WHERE id = ?', [institutionId]);
			}
			if (instructorId) {
				await app.get(MikroORM).em.getConnection().execute('DELETE FROM instructor WHERE id = ?', [instructorId]);
			}
		}
	});

	it('finds a cross-listed section by course and pages its assignments without duplicates', async () => {
		const server = request(app.getHttpServer());
		const sectionId = '00000000-0000-4000-8000-000000000221';
		const finder = await server.get('/api/v1/catalog/section/finder')
			.query({ q: 'European Cultural History', availability: 'available' }).expect(200);
		const section = finder.body.sectionList.find((item: { id: string }) => item.id === sectionId);
		expect(section.availableGameCount).toBe(2);
		expect(section.courseList).toHaveLength(2);

		const ids: string[] = [];
		for (const offset of [0, 1, 2]) {
			const page = await server.get('/api/v1/catalog/section-game-listing')
				.query({ sectionId, offset, limit: 1 }).expect(200);
			expect(page.body.totalItemCount).toBe(2);
			expect(page.body.sectionGameListingList).toHaveLength(offset < 2 ? 1 : 0);
			if (offset < 2) ids.push(page.body.sectionGameListingList[0].id);
		}
		expect(new Set(ids).size).toBe(2);
	});

	it('lists the assigned section once and shows the instructor the same live grade as the student', async () => {
		const adminAgent = request.agent(app.getHttpServer());
		await adminAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const instructorListResponse = await adminAgent
			.get('/api/v1/admin/instructors')
			.query({ q: 'user2-instructor' })
			.expect(200);
		expect(instructorListResponse.body.instructorList).toEqual([
			expect.objectContaining({ hasAccount: true, slug: 'user2-instructor' }),
		]);
		const instructorId = instructorListResponse.body.instructorList[0].id;
		const instructorDetailResponse = await adminAgent
			.get(`/api/v1/admin/instructors/${instructorId}`)
			.expect(200);
		expect(instructorDetailResponse.body.instructor.accountUser.email).toBe('user2@scholark.com');

		const instructorAgent = request.agent(app.getHttpServer());
		const loginResponse = await instructorAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user2@scholark.com', password: 'password' })
			.expect(200);
		expect(loginResponse.body.roles).toEqual(expect.arrayContaining(['instructor']));

		const sectionResponse = await instructorAgent
			.get('/api/v1/instructor/me/sections')
			.expect(200);
		const sectionSlugList = sectionResponse.body.sectionList.map(({ slug }: { slug: string }) => slug);
		// The default seed cross-lists Florence under two courses. It should still be one section.
		expect(sectionSlugList.filter((slug: string) => slug === 'florence-seminar-fall-2026')).toHaveLength(1);
		const section = sectionResponse.body.sectionList.find(
			({ slug }: { slug: string }) => slug === 'florence-seminar-fall-2026',
		);
		expect(section).toBeDefined();
		expect(section.courseList).toHaveLength(2);
		const page = await instructorAgent.get('/api/v1/instructor/me/sections')
			.query({ sectionId: section.id, search: section.name, offset: 0, limit: 1 }).expect(200);
		expect(page.body.totalItemCount).toBe(1);
		expect(page.body.sectionList[0].courseList).toHaveLength(2);
		const emptyPage = await instructorAgent.get('/api/v1/instructor/me/sections')
			.query({ sectionId: section.id, offset: 1, limit: 1 }).expect(200);
		expect(emptyPage.body).toMatchObject({ totalItemCount: 1, sectionList: [] });
		await instructorAgent.get('/api/v1/instructor/me/sections').query({ limit: 51 }).expect(400);
		const library = await adminAgent.get('/api/v1/user/me/library')
			.query({ scope: 'section', view: 'summary', limit: 1 }).expect(200);
		expect(library.body.itemList).toHaveLength(1);
		expect(library.body.totalItemCount).toBeGreaterThanOrEqual(1);
		expect(library.body.institutionList).toEqual(expect.arrayContaining([expect.objectContaining({ id: section.institution.id })]));
		const sectionId = section.id;
		const sectionDetailResponse = await instructorAgent
			.get(`/api/v1/instructor/me/sections/${sectionId}`)
			.expect(200);
		const mecenasListing = sectionDetailResponse.body.sectionGameListingList.find(
			(item: { id: string }) => item.id === '00000000-0000-4000-8000-000000000231',
		);
		const seededLearner = mecenasListing.studentList.find(
			(student: { email: string }) => student.email === 'user1@scholark.com',
		);
		expect(seededLearner.progress.summary).toMatchObject({ completionPercent: 85, completed: true });
		expect(seededLearner.gradeResult).toMatchObject({
			isFinal: false,
			content: { gradingProgress: 'fully_graded', scoreGiven: 85, scoreMaximum: 100 },
		});
	});

	it('grades a section game from progress using an instructor rule', async () => {
		const instructorAgent = request.agent(app.getHttpServer());
		await instructorAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user2@scholark.com', password: 'password' })
			.expect(200);

		const sectionListResponse = await instructorAgent.get('/api/v1/instructor/me/sections').expect(200);
		const sectionContextList = await Promise.all(sectionListResponse.body.sectionList.map(async (section: { id: string }) => {
			const sectionResponse = await instructorAgent
				.get(`/api/v1/instructor/me/sections/${section.id}`)
				.expect(200);

			return { section, listingList: sectionResponse.body.sectionGameListingList };
		}));
		const sectionContext = sectionContextList.find(({ listingList }) => listingList.some(
			(item: { studentList: unknown[]; gradingRule?: unknown }) => item.studentList.length > 0 && !item.gradingRule,
		));
		const section = sectionContext?.section;
		const listing = sectionContext?.listingList.find(
			(item: { studentList: unknown[]; gradingRule?: unknown }) => item.studentList.length > 0 && !item.gradingRule,
		);
		expect(listing).toBeDefined();
		expect(section).toBeDefined();

		const entityManager = app.get(MikroORM).em.fork();
		const learner = await entityManager.findOne(User, { email: 'user1@scholark.com' });
		const license = await entityManager.findOne(GameLicense, {
			user: learner!,
			sectionGameListing: listing.id,
		});
		expect(license).toBeTruthy();
		const sectionGameListing = await entityManager.findOne(SectionGameListing, { id: listing.id });
		expect(sectionGameListing).toBeDefined();
		const originalWindow = {
			endAt: sectionGameListing!.endAt,
			gradesFrozenAt: sectionGameListing!.gradesFrozenAt ?? null,
			gradeFreezeCursor: sectionGameListing!.gradeFreezeCursor ?? null,
			gradeFreezeFailureCount: 0, gradeFreezeRetryAt: null,
		};

		const gradingRuleIdList: string[] = [];
		const batchEmailPrefix = `grade-batch-${crypto.randomUUID()}-`;
		const learnerAgent = request.agent(app.getHttpServer());
		const gameAgent = request.agent(app.getHttpServer());
		try {
			await learnerAgent
				.post('/api/v1/auth/login')
				.send({ email: 'user1@scholark.com', password: 'password' })
				.expect(200);
			const launchResponse = await learnerAgent
				.post(`/api/v1/user/me/library/${license!.id}/launch`)
				.expect(201);
			await gameAgent
				.post('/api/v1/game/launch/exchange')
				.send({ launchTicket: launchResponse.body.launchTicket })
				.expect(303);
			const gameOrigin = process.env.GAME_PROXY_PUBLIC_ORIGIN?.trim()
				? new URL(process.env.GAME_PROXY_PUBLIC_ORIGIN).origin
				: `http://localhost:${process.env.PORT ?? '3001'}`;
			const firstProgressPayload = {
				schemaVersion: 1,
				sectionList: [{ sectionIndex: '0', metrics: { points: 80 }, completed: true }],
				summary: { completed: true },
			};
			await gameAgent
				.put('/api/v1/game/progress')
				.set('Origin', gameOrigin)
				.send(firstProgressPayload)
				.expect(200);

			const createRuleResponse = await instructorAgent
				.post(`/api/v1/instructor/me/sections/${section.id}/game-listings/${listing.id}/grading-rules`)
				.send({
					method: 'completion_points',
					progressSchemaVersion: 1,
					schemaVersion: 1,
					scoreMaximum: 100,
					levelPoints: { '0': 100 },
					passFailRanges: [{ minimum: 0, maximum: 100, value: 'pass' }],
					sectionIndexList: ['0'],
				})
				.expect(201);
			gradingRuleIdList.push(createRuleResponse.body.id);
			expect(createRuleResponse.body.revision).toBe(1);

			const updatedSectionResponse = await instructorAgent
				.get(`/api/v1/instructor/me/sections/${section.id}`)
				.expect(200);
			const updatedListing = updatedSectionResponse.body.sectionGameListingList.find(
				(item: { id: string }) => item.id === listing.id,
			);
			const learnerResult = updatedListing.studentList.find((student: { id: string }) => student.id === learner!.id);
			expect(updatedListing.gradingRule.id).toBe(createRuleResponse.body.id);
			expect(learnerResult.gradeResult).toMatchObject({ isFinal: false, content: { scoreGiven: 100 } });
			const summary = await learnerAgent.get('/api/v1/user/me/library?scope=section&view=summary').expect(200);
			const summaryItem = summary.body.itemList.find((item: { id: string }) => item.id === license!.id);
			expect(summaryItem.gradeResult.content).toMatchObject({ scoreGiven: 100, sectionResultList: [] });
			expect(summaryItem.progress.sectionList).toBeUndefined();

			await gameAgent
				.put('/api/v1/game/progress')
				.set('Origin', gameOrigin)
				.send(firstProgressPayload)
				.expect(200);
			expect(await entityManager.count(GameGradeResult, { gameLicense: license! })).toBe(0);

			await gameAgent
				.put('/api/v1/game/progress')
				.set('Origin', gameOrigin)
				.send({
					...firstProgressPayload,
					sectionList: [{ sectionIndex: '0', metrics: { points: 70 }, completed: true }],
				})
				.expect(200);
			const updatedSnapshotGradeResponse = await instructorAgent
				.get(`/api/v1/instructor/me/sections/${section.id}`)
				.expect(200);
			const updatedSnapshotListing = updatedSnapshotGradeResponse.body.sectionGameListingList.find(
				(item: { id: string }) => item.id === listing.id,
			);
			const updatedSnapshotLearner = updatedSnapshotListing.studentList.find((student: { id: string }) => student.id === learner!.id);
			expect(updatedSnapshotLearner.gradeResult).toMatchObject({ isFinal: false, content: { scoreGiven: 100 } });
			expect(await entityManager.count(GameGradeResult, { gameLicense: license! })).toBe(0);

			const revisedRuleResponse = await instructorAgent
				.post(`/api/v1/instructor/me/sections/${section.id}/game-listings/${listing.id}/grading-rules`)
				.send({
					method: 'completion_points',
					progressSchemaVersion: 1,
					schemaVersion: 1,
					scoreMaximum: 50,
					levelPoints: { '0': 50 },
					passFailRanges: [{ minimum: 0, maximum: 50, value: 'pass' }],
					sectionIndexList: ['0'],
				})
				.expect(201);
			gradingRuleIdList.push(revisedRuleResponse.body.id);
			expect(revisedRuleResponse.body.id).toBe(createRuleResponse.body.id);
			expect(revisedRuleResponse.body.revision).toBe(2);

			const revisedSectionResponse = await instructorAgent
				.get(`/api/v1/instructor/me/sections/${section.id}`)
				.expect(200);
			const revisedListing = revisedSectionResponse.body.sectionGameListingList.find(
				(item: { id: string }) => item.id === listing.id,
			);
			expect(revisedListing.isGradingFinalized).toBe(false);
			const revisedLearnerResult = revisedListing.studentList.find((student: { id: string }) => student.id === learner!.id);
			expect(revisedLearnerResult.gradeResult).toMatchObject({ isFinal: false, content: { scoreGiven: 50 } });
			expect(await entityManager.count(GameGradeResult, { gameLicense: license! })).toBe(0);

			const progressSnapshot = await entityManager.findOne(GameProgressSnapshot, { gameLicense: license! });
			const latestGradingRule = await entityManager.findOne(SectionGameGradingRule, { id: revisedRuleResponse.body.id });
			const frozenAt = new Date(Math.max(
				progressSnapshot!.updatedAt!.getTime(),
				latestGradingRule!.createdAt!.getTime(),
			) + 1);
			await entityManager.nativeUpdate(SectionGameListing, { id: listing.id }, { endAt: frozenAt });

			await gameAgent
				.put('/api/v1/game/progress')
				.set('Origin', gameOrigin)
				.send({
					...firstProgressPayload,
					sectionList: [{ sectionIndex: '0', metrics: { points: 10 }, completed: true }],
				})
				.expect(200);
			while (await app.get(FreezeDueSectionGradesCommand).execute(new Date(frozenAt.getTime() + 1))) { /* Drain due batches. */ }
			expect(await entityManager.count(GameGradeResult, { gameLicense: license!, frozen: true })).toBe(1);

			const frozenSectionResponse = await instructorAgent
				.get(`/api/v1/instructor/me/sections/${section.id}`)
				.query({ listingId: listing.id, studentId: learner!.id })
				.expect(200);
			const frozenListing = frozenSectionResponse.body.sectionGameListingList.find(
				(item: { id: string }) => item.id === listing.id,
			);
			expect(frozenListing.isGradingFinalized).toBe(true);
			const frozenLearner = frozenListing.studentList.find((student: { id: string }) => student.id === learner!.id);
			expect(frozenLearner.progress.sectionList[0].metrics.points).toBe(10);
			expect(frozenLearner.gradeResult).toMatchObject({
				isFinal: true,
				content: { scoreGiven: 50, scoreMaximum: 50 },
			});

			await instructorAgent
				.post(`/api/v1/instructor/me/sections/${section.id}/game-listings/${listing.id}/grading-rules`)
				.send({
					method: 'completion_points',
					progressSchemaVersion: 1,
					schemaVersion: 1,
					scoreMaximum: 100,
					levelPoints: { '0': 100 },
					passFailRanges: [{ minimum: 0, maximum: 100, value: 'pass' }],
					sectionIndexList: ['0'],
				})
				.expect(201);

			// Include a second batch, even when the demo course has a single student.
			await entityManager.getConnection().execute(`
				WITH students AS (
					INSERT INTO user_account (email, created_at, updated_at)
					SELECT ? || n || '@test.invalid', now(), now() FROM generate_series(1, 100) n RETURNING id
				)
				INSERT INTO game_license (user_id, section_game_listing_id, game_version_id, language, course_type, start_at, end_at, created_at)
				SELECT students.id, l.id, l.game_version_id, l.language, l.course_type, l.start_at, l.end_at, now()
				FROM students CROSS JOIN section_game_listing l WHERE l.id = ?
			`, [batchEmailPrefix, listing.id]);
			const expectPending = async () => {
				const response = await learnerAgent.get('/api/v1/user/me/library').expect(200);
				const item = response.body.itemList.find((value: { id: string }) => value.id === license!.id);
				expect(item.gradeCalculationState).toBe('pending');
				expect(item.gradeResult).toBeUndefined();
			};
			await expectPending();
			const worker = app.get(FreezeDueSectionGradesCommand);
			const now = new Date();
			const failOnce = jest.spyOn(app.get(CalculateGameLicenseGradeCommand), 'freezeBatch').mockRejectedValueOnce(new Error('interrupted batch'));
			try {
				await worker.execute(now);
				const deferred = await entityManager.findOneOrFail(SectionGameListing, { id: listing.id }, { refresh: true });
				expect(deferred.gradeFreezeFailureCount).toBe(1);
				expect(deferred.gradeFreezeRetryAt!.getTime()).toBe(now.getTime() + 5000);
			} finally {
				failOnce.mockRestore();
			}
			const retryAt = new Date(now.getTime() + 5001);
			expect(await worker.execute(retryAt)).toBe(true);
			expect(await entityManager.count(GameGradeResult, { gradingRule: gradingRuleIdList[0], ruleRevision: 3 })).toBe(100);
			await expectPending();
			// A second edit must reset the cursor and invalidate the partial replacement.
			await instructorAgent.post(`/api/v1/instructor/me/sections/${section.id}/game-listings/${listing.id}/grading-rules`)
				.send({
					method: 'completion_points', progressSchemaVersion: 1, schemaVersion: 1,
					scoreMaximum: 100, levelPoints: { '0': 100 }, sectionIndexList: ['0'],
					letterGradeRanges: [{ minimum: 0, maximum: 100, value: 'A' }],
				}).expect(201);
			await expectPending();
			// A worker on another connection must skip the locked listing.
			const competingManager = entityManager.fork();
			await competingManager.begin();
			try {
				await competingManager.findOneOrFail(SectionGameListing, { id: listing.id }, { lockMode: LockMode.PESSIMISTIC_WRITE });
				expect(await worker.execute(retryAt)).toBe(false);
			} finally {
				await competingManager.rollback();
			}
			for (let batch = 0; batch < 3; batch++) await worker.execute(retryAt);
			expect(await entityManager.count(GameGradeResult, { gradingRule: gradingRuleIdList[0], ruleRevision: 4 })).toBe(101);
			expect(await entityManager.count(GameGradeResult, { gameLicense: license! })).toBe(1);

			const libraryResponse = await learnerAgent.get('/api/v1/user/me/library').expect(200);
			const libraryItem = libraryResponse.body.itemList.find((item: { id: string }) => item.id === license!.id);
			expect(libraryItem.gradeResult).toMatchObject({
				isFinal: true,
				content: { scoreGiven: 100, scoreMaximum: 100 },
			});

			const studentAgent = request.agent(app.getHttpServer());
			await studentAgent
				.post('/api/v1/auth/login')
				.send({ email: 'user1@scholark.com', password: 'password' })
				.expect(200);
			await studentAgent
				.post(`/api/v1/instructor/me/sections/${section.id}/game-listings/${listing.id}/grading-rules`)
				.send({})
				.expect(403);
		} finally {
			await entityManager.nativeUpdate(SectionGameListing, { id: listing.id }, originalWindow);
			if (gradingRuleIdList.length) {
				await entityManager.nativeDelete(GameGradeResult, { gradingRule: { $in: gradingRuleIdList } });
			}
			await entityManager.nativeDelete(User, { email: { $like: batchEmailPrefix + '%' } });
			await entityManager.nativeDelete(GameProgressSnapshot, { gameLicense: license! });
			if (gradingRuleIdList.length > 0) {
				await entityManager.nativeDelete(SectionGameGradingRule, { id: { $in: gradingRuleIdList } });
			}
		}
	});

	it('invites a new instructor, activates the account, and reports instructor access', async () => {
		const adminAgent = request.agent(app.getHttpServer());
		await adminAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const suffix = Date.now();
		const email = `e2e-instructor-${suffix}@example.com`;
		const slug = `e2e-instructor-invitation-${suffix}`;
		const mailer = app.get<Transporter>(MailerClient());
		let invitationEmailText = '';
		const sendMailSpy = jest.spyOn(mailer, 'sendMail').mockImplementation(async (message) => {
			invitationEmailText = String(message.text ?? '');
			return {} as never;
		});
		let instructorId: string | undefined;
		let instructorUserId: string | undefined;

		try {
			const instructorResponse = await adminAgent
				.post('/api/v1/admin/instructors')
				.send({ sectionIdList: [], institutionIdList: [], name: 'E2E Invited Instructor', slug })
				.expect(201);
			instructorId = instructorResponse.body.instructor.id;

			const invitationResponse = await adminAgent
				.post(`/api/v1/admin/instructors/${instructorId}/account/invitation`)
				.send({ email })
				.expect(201);
			expect(invitationResponse.body.message).toContain(email);
			expect(invitationResponse.body.invitationUrl).toEqual(expect.any(String));
			expect(sendMailSpy).toHaveBeenCalledTimes(1);

			const invitationUrl = invitationEmailText.match(/https?:\/\/\S+/)?.[0];
			expect(invitationUrl).toBeDefined();
			const token = new URL(invitationUrl!).searchParams.get('token');
			expect(token).toBeTruthy();

			const detailsResponse = await request(app.getHttpServer())
				.get('/api/v1/instructor-invitation')
				.query({ token })
				.expect(200);
			expect(detailsResponse.body).toMatchObject({
				accountExists: false,
				email,
				instructorName: 'E2E Invited Instructor',
			});

			const acceptResponse = await request(app.getHttpServer())
				.post('/api/v1/instructor-invitation/accept')
				.send({ firstName: 'E2E', lastName: 'Instructor', password: 'e2e-secure-password', token })
				.expect(201);
			expect(acceptResponse.body).toMatchObject({ accountCreated: true, email });

			const entityManager = app.get(MikroORM).em.fork();
			const user = await entityManager.findOne(User, { email });
			expect(user?.status).toBe(UserStatus.ACTIVE);
			instructorUserId = user?.id;
			expect(await entityManager.findOne(InstructorInvitation, { tokenHash: InstructorInvitation.hashTokenValue(token!) })).toMatchObject({ acceptedAt: expect.any(Date) });
			expect(await entityManager.findOne(InstructorUser, { user: user!.id, instructor: instructorId })).toBeDefined();

			const instructorAgent = request.agent(app.getHttpServer());
			const loginResponse = await instructorAgent
				.post('/api/v1/auth/login')
				.send({ email, password: 'e2e-secure-password' })
				.expect(200);
			expect(loginResponse.body.roles).toEqual(expect.arrayContaining(['instructor']));
			instructorUserId = loginResponse.body.id;
			await instructorAgent.get('/api/v1/instructor/me/sections').expect(200).expect({ sectionList: [] });
			await instructorAgent.post('/api/v1/auth/logout').expect(200);

			await request(app.getHttpServer())
				.post('/api/v1/instructor-invitation/accept')
				.send({ token })
				.expect(404);
		} finally {
			sendMailSpy.mockRestore();
			if (instructorId) {
				const entityManager = app.get(MikroORM).em.fork();
				await entityManager.nativeDelete(InstructorUser, { instructor: instructorId });
				await entityManager.nativeDelete(InstructorInvitation, { instructor: instructorId });
				if (instructorUserId) {
					await entityManager.nativeDelete(AccountIdentity, { user: instructorUserId });
					await entityManager.nativeDelete(User, { id: instructorUserId });
				}
				await entityManager.nativeDelete(Instructor, { id: instructorId });
			}
		}
	});

	it('lists section game listings for administration', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		const response = await agent
			.get('/api/v1/admin/section-game-listings')
			.query({ limit: 10, offset: 0 })
			.expect(200);

		expect(response.body).toHaveProperty('sectionGameListingList');
	});

	it('revokes persisted Passport sessions by user', async () => {
		const agent = request.agent(app.getHttpServer());
		const loginResponse = await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		await agent.get('/api/v1/user/me').expect(200);
		await app.get(RedisExpressSessionRevoker).revoke(loginResponse.body.id);
		await agent.get('/api/v1/user/me').expect(401);
	});

	it('rejects acquiring a section listing already in the student library', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		await agent
			.post('/api/v1/catalog/section-game-listing/00000000-0000-4000-8000-000000000232/acquisition')
			.expect(422);
	});

	it('validates acquisition-code input before database access', async () => {
		const agent = request.agent(app.getHttpServer());
		await agent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);

		await agent
			.post('/api/v1/catalog/section-game-listing/00000000-0000-4000-8000-000000000800/redeem-code')
			.send({ code: '' })
			.expect(400);
	});

	it('creates, redeems, and reports an acquisition code', async () => {
		const adminAgent = request.agent(app.getHttpServer());
		const studentAgent = request.agent(app.getHttpServer());
		await adminAgent
			.post('/api/v1/auth/login')
			.send({ email: 'user1@scholark.com', password: 'password' })
			.expect(200);
		await studentAgent
			.post('/api/v1/auth/login')
			.send({ email: 'student2@scholark.com', password: 'password' })
			.expect(200);

		const entityManager = app.get(MikroORM).em.fork();
		const seedSectionGameListing = await entityManager.findOne(
			SectionGameListing,
			{ id: '00000000-0000-4000-8000-000000000941' },
			{ populate: ['section.institution', 'section.courseList', 'gameVersion'] },
		);
		expect(seedSectionGameListing).toBeDefined();
		const suffix = `${Date.now()}`;
		const section = entityManager.create(Section, {
			code: `LEDGER-${suffix}`,
			institution: seedSectionGameListing!.section.institution,
			language: 'en',
			name: `Ledger test ${suffix}`,
			slug: `ledger-test-${suffix}`,
			status: EducationCatalogStatus.ACTIVE,
		});
		section.courseList.set(seedSectionGameListing!.section.courseList.getItems());
		const now = new Date();
		const sectionGameListing = entityManager.create(SectionGameListing, {
			section,
			courseType: seedSectionGameListing!.courseType,
			designatedPayor: SectionGameListingDesignatedPayor.INSTITUTION,
			endAt: new Date(now.getTime() + 86_400_000),
			gameVersion: seedSectionGameListing!.gameVersion,
			language: seedSectionGameListing!.language,
			licenseDurationDays: 120,
			publishedAt: now,
			startAt: new Date(now.getTime() - 60_000),
		});
		entityManager.persist([section, sectionGameListing]);
		await entityManager.flush();
		const sectionGameListingId = sectionGameListing.id!;

		const createResponse = await adminAgent
			.post('/api/v1/admin/acquisition-codes')
			.send({ sectionGameListingId, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), quantity: 1 })
			.expect(201);
		const rawCode = createResponse.body.codeList[0] as string;
		const codeEntity = await entityManager.findOne(AcquisitionCode, { codeDigest: digestAcquisitionCode(rawCode) });
		expect(rawCode).toEqual(expect.any(String));
		expect(codeEntity?.id).toBeDefined();

		const redemptionResponse = await studentAgent
			.post(`/api/v1/catalog/section-game-listing/${sectionGameListingId}/redeem-code`)
			.send({ code: rawCode })
			.expect(200);
		expect(redemptionResponse.body.licenseDurationDays).toBe(120);
		const acquisition = await entityManager.findOne(GameAcquisition, { license: redemptionResponse.body.licenseId });
		expect(acquisition).toBeDefined();

		const detailResponse = await adminAgent
			.get(`/api/v1/admin/acquisition-codes/${codeEntity!.id}`)
			.expect(200);
		expect(detailResponse.body).toEqual(expect.objectContaining({
			sectionName: section.name,
			code: rawCode,
			fullCodeAvailable: true,
			institutionName: seedSectionGameListing!.section.institution.name,
			redemptionList: [expect.objectContaining({ userEmail: 'student2@scholark.com' })],
			eventList: expect.arrayContaining([
				expect.objectContaining({ eventType: 'code_issued', actorType: 'admin' }),
				expect.objectContaining({ eventType: 'code_redeemed', actorType: 'user' }),
			]),
		}));
		expect(JSON.stringify(detailResponse.body.eventList)).not.toContain(rawCode);
		expect(JSON.stringify(detailResponse.body.redemptionList)).not.toContain(rawCode);

		const acquisitionDetailResponse = await adminAgent
			.get(`/api/v1/admin/billing/acquisitions/${acquisition!.id}`)
			.expect(200);
		expect(acquisitionDetailResponse.body.codeRedemption).toEqual(expect.objectContaining({
			codeId: codeEntity!.id,
			codeMask: `******-******-**${getAcquisitionCodeSuffix(rawCode)}`,
		}));
		expect(JSON.stringify(acquisitionDetailResponse.body)).not.toContain(rawCode);
		expect(acquisitionDetailResponse.body.eventList).toEqual(
			expect.arrayContaining([expect.objectContaining({ eventType: 'code_redeemed', actorType: 'user' })]),
		);
	});

	afterAll(async () => {
		await app.close();
		expect(unexpectedPaymentCall).not.toHaveBeenCalled();
	});
});
