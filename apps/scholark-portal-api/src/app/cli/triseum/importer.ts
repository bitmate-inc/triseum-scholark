import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import {
	Collection,
	type EntityClass,
	type EntityManager,
	FlushMode,
	LockMode
} from '@mikro-orm/core';

import { validateSectionGameListingLicenseTerms } from '../../core/feature/admin/command/validate.section.game.listing.license.terms';
import { validateSectionGameListingPricing } from '../../core/feature/admin/command/validate.section.game.listing.pricing';
import { LegacyImportMapping } from '../../core/feature/catalog/model/legacy.import.mapping.entity';
import { Course } from '../../core/feature/education/model/course.entity';
import { Institution } from '../../core/feature/education/model/institution.entity';
import { Section } from '../../core/feature/education/model/section.entity';
import { SectionGameListing, SectionGameListingDesignatedPayor } from '../../core/feature/education/model/section.game.listing.entity';
import { parseBrowserRuntimeUrl } from '../../core/feature/game/model/browser.runtime.url';
import { isDocumentUrl } from '../../core/feature/game/model/document.url';
import { EulaRevision } from '../../core/feature/game/model/eula.revision.entity';
import { Game } from '../../core/feature/game/model/game.entity';
import { GameResource } from '../../core/feature/game/model/game.resource.entity';
import { GameVersion } from '../../core/feature/game/model/game.version.entity';
import { Publisher } from '../../core/feature/publisher/model/publisher.entity';
import { Currency } from '../../core/shared/commerce/model/currency';
import { Money } from '../../core/shared/commerce/model/money.entity';
import {
	deriveListingTerms,
	legacyPayor,
	type ListingTerms
} from './listing-terms';
import type {
	Domain,
	Product,
	Source
} from './source';

type ReportStatus = 'created' | 'adopted' | 'updated' | 'unchanged' | 'conflict' | 'held' | 'missing';
export type ImportManifest = {
	adopt?: Record<string, string>;
	classrooms?: Record<string, { institution?: string; courseName?: string; language?: string; courseCode?: string }>;
	listings?: Record<string, ListingTerms>;
	runtimes?: Record<string, string>;
};
type RecordData = Record<string, unknown>;
type Group = { name?: string; contents?: { name?: string; description?: string; url?: string; type?: string }[] };
type Builds = {
	links?: { game?: { browser?: { web?: string }; downloadHref?: string } };
	installInstructions?: string; installInstructions_instructor?: string; installInstructions_instrutor?: string;
	getStartedVideo?: string; tutorial?: string;
	resources?: { instructor?: Group[]; student?: Group[] };
};

function json<T>(value: unknown): T {
	return (typeof value === 'string' ? JSON.parse(value) : value ?? {}) as T;
}

function slug(value: string) {
	return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'legacy';
}

function hash(value: unknown) {
	return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function normalized(value: unknown): unknown {
	if (value == null) return null;
	if (value instanceof Date) return value.toISOString();
	if (value instanceof Money) return { currency: value.currency, minorUnitAmount: value.minorUnitAmount };
	if (value instanceof Collection) return value.getIdentifiers();
	if (Array.isArray(value)) return value.map(normalized);
	if (typeof value === 'object' && 'id' in value) return value.id;
	return value;
}

function isBrowserRuntimeUrl(value: unknown): value is string {
	const url = parseBrowserRuntimeUrl(value);
	return Boolean(url && !url.hash);
}

function getBrowserUrl(builds: Builds) {
	const runtime = builds.links?.game;
	const web = runtime?.browser?.web;
	if (isBrowserRuntimeUrl(web)) return web;
	const combined = runtime?.downloadHref && web ? runtime.downloadHref + web : null;
	return isBrowserRuntimeUrl(combined) ? combined : null;
}

function productRelease(product: Product) {
	const title = product.shortName.trim().replace(/\s+Demo$/i, '');
	const release = product.name.slice(title.length).trim().replace(/^v(?=\d|MVP)/i, '').replace(/ \(Alpha\)$/i, ' Alpha');
	return { title, release };
}

export class TriseumImporter {

	private readonly mappings = new Map<string, LegacyImportMapping>();
	private readonly targets = new Map<string, { id?: string }>();
	private readonly records = new Map<string, { key: string; status: ReportStatus; detail?: string }>();
	private readonly adoptedTargets = new Set<string>();
	private readonly seen = new Set<string>();

	constructor(private readonly em: EntityManager, private readonly manifest: ImportManifest, private readonly apply: boolean) {}

	async run(source: Source, only?: Domain) {
		this.em.setFlushMode(FlushMode.COMMIT);
		if (this.apply) await this.em.getConnection().execute('SELECT pg_advisory_xact_lock(183607128, 1)', [], 'all', this.em.getTransactionContext());
		// Keep every mapping in the selected domains so missing source records and duplicate adoptions are still detected.
		const prefixList = only === 'listings' ? ['classrooms/listing/', 'classrooms/section/', 'games/version/']
			: only === 'classrooms' ? ['classrooms/', 'institutions/institution/', 'games/version/']
				: only ? [`${only}/`] : [];
		const mappingFilter = prefixList.length
			? { $or: prefixList.map(prefix => ({ sourceKey: { $like: `${prefix}%` } })) } : {};
		for (const mapping of await this.em.find(LegacyImportMapping, mappingFilter)) {
			this.mappings.set(mapping.sourceKey, mapping);
			this.adoptedTargets.add(`${mapping.targetType}:${mapping.targetId}`);
		}
		if (!only || only === 'games') await this.games(source);
		if (!only || only === 'institutions') await this.institutions(source);
		if (!only || only === 'classrooms') await this.classrooms(source);
		if (!only || only === 'classrooms' || only === 'listings') await this.listings(source);
		const sourcePrefix = only === 'listings' ? 'classrooms/listing/' : only && `${only}/`;
		for (const key of this.mappings.keys()) {
			if ((!sourcePrefix || key.startsWith(sourcePrefix)) && !this.seen.has(key)) {
				this.report(key, 'missing', 'Source record no longer resolves. Target retained.');
			}
		}
		if (this.apply) await this.em.flush();
		const records = [...this.records.values()];
		const counts: Record<string, Partial<Record<ReportStatus, number>>> = {};
		for (const { key, status } of records) {
			const entity = key.split('/')[1]!;
			const totals = counts[entity] ??= {};
			totals[status] = (totals[status] ?? 0) + 1;
		}
		return {
			dryRun: !this.apply, source: {
				products: source.products.length, institutions: source.institutions.length,
				classrooms: source.classrooms.length, listingCandidates: source.assignments.length 
			}, counts, records 
		};
	}

	private report(key: string, status: ReportStatus, detail?: string) {
		this.seen.add(key);
		this.records.set(key, { key, status, detail });
	}

	private mappedIdList(keyList: string[]): string[] {
		return [...new Set(keyList.flatMap(key => {
			const id = this.mappings.get(key)?.targetId;
			return id ? [id] : [];
		}))];
	}

	private async lookup<T extends { id?: string }>(key: string, entity: EntityClass<T>): Promise<T | undefined> {
		const cached = this.targets.get(key);
		if (cached) return cached as T;
		const mapping = this.mappings.get(key);
		if (!mapping || mapping.targetType !== entity.name) return;
		return (await this.em.findOne(entity, { id: mapping.targetId } as never)) ?? undefined;
	}

	private async save<T extends { id?: string }>(
		key: string, entity: EntityClass<T>, data: RecordData,
		options: { found?: T | null; locked?: ReadonlyMap<string, T>; adopt?: boolean; metadata?: RecordData } = {},
	): Promise<T | undefined> {
		if (this.targets.has(key)) return this.targets.get(key) as T;
		const mapping = this.mappings.get(key);
		const explicitId = this.manifest.adopt?.[key];
		const targetId = mapping?.targetId ?? explicitId;
		if (mapping && mapping.targetType !== entity.name) throw new Error(`Invalid target type for ${key}`);
		const target = targetId
			? options.locked?.get(targetId) ?? await this.em.findOne(entity, { id: targetId } as never, this.apply ? { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true } : {})
			: options.found;
		if ((targetId && !target) || (!mapping && target && !explicitId && !options.adopt)) {
			this.report(key, 'held', targetId ? 'Mapped target missing' : 'Existing record requires manifest adoption');
			return;
		}
		if (!mapping && target && ['publisher', 'game', 'institution', 'section', 'gameVersion'].some((field) =>
			field in data && field in target && normalized(data[field]) !== normalized((target as RecordData)[field]))) {
			this.report(key, 'held', 'Existing record belongs to a different parent');
			return;
		}
		if (!mapping && target && this.adoptedTargets.has(`${entity.name}:${target.id}`)) {
			this.report(key, 'held', 'Target already mapped to a different source record');
			return;
		}
		const fields = Object.fromEntries(Object.entries(data).map(([field, value]) => [field, normalized(value)]));
		const sourceHash = hash({ fields, metadata: options.metadata });
		const stored = target ?? this.em.create(entity, { id: randomUUID(), ...data } as never, { persist: false });
		if (!mapping) {
			this.report(key, target ? 'adopted' : 'created');
			const entry = this.em.create(LegacyImportMapping, {
				sourceKey: key, targetType: entity.name, targetId: stored.id!,
				sourceHash, lastImported: fields, sourceMetadata: options.metadata 
			}, { persist: false });
			this.mappings.set(key, entry);
			this.adoptedTargets.add(`${entity.name}:${stored.id}`);
			if (this.apply) this.em.persist([stored, entry]);
		} else {
			const previous = { ...mapping.lastImported };
			const changes: RecordData = {};
			const conflicts: string[] = [];
			const current = stored as RecordData;
			const published = Boolean(current.publishedAt);
			if ('courseList' in data && current.courseList instanceof Collection && !current.courseList.isInitialized()) {
				await current.courseList.init();
			}
			for (const [field, desired] of Object.entries(fields)) {
				const actual = normalized(current[field]);
				if (isDeepStrictEqual(actual, desired)) {
					previous[field] = desired;
					continue;
				}
				if (isDeepStrictEqual(previous[field], desired)) continue;
				if (published || !isDeepStrictEqual(actual, previous[field])) {
					conflicts.push(field);
					continue;
				}
				changes[field] = data[field];
				previous[field] = desired;
			}
			const changed = Object.keys(changes).length > 0;
			const sourceChanged = sourceHash !== mapping.sourceHash;
			if (this.apply && !conflicts.length) {
				if (changed) this.em.assign(stored, changes as never);
				mapping.lastImported = previous;
				mapping.sourceHash = sourceHash;
				mapping.sourceMetadata = options.metadata;
			}
			this.report(key, conflicts.length ? 'conflict' : changed || sourceChanged ? 'updated' : 'unchanged',
				conflicts.length ? conflicts.join(', ') : undefined);
		}
		this.targets.set(key, stored);
		return stored;
	}

	private async games(source: Source) {
		const publisherIdSet = new Set(source.products.map(({ publisherID }) => publisherID));
		for (const publisher of source.publishers.filter(({ publisherID }) => publisherIdSet.has(publisherID))) {
			const legacySlug = slug(publisher.name);
			const publisherSlug = legacySlug === 'triseum-com-llc' ? 'triseum' : legacySlug;
			await this.save(`games/publisher/${publisher.publisherID}`, Publisher, { name: publisher.name.trim(), slug: publisherSlug },
				{ found: await this.em.findOne(Publisher, { slug: publisherSlug }), adopt: publisherSlug === 'triseum' });
		}
		for (const product of source.products) {
			const { title, release } = productRelease(product);
			const key = `games/version/${product.productID}`;
			const publisher = await this.lookup(`games/publisher/${product.publisherID}`, Publisher);
			if (!publisher || !release) {
				this.report(key, 'held', 'Missing publisher or release name');
				continue;
			}
			const gameSlug = slug(title);
			const legacyGameKey = `games/game/${product.publisherID}:${gameSlug}`;
			const found = await this.em.findOne(Game, { slug: gameSlug }, { populate: ['publisher'] });
			const game = await this.save(legacyGameKey, Game, { title, slug: gameSlug, publisher },
				{ found, adopt: found?.publisher.id === publisher.id });
			if (!game) {
				this.report(key, 'held', 'Game could not be resolved');
				continue;
			}
			const builds = json<Builds>(product.builds);
			const runtime = this.manifest.runtimes?.[product.productID] ?? getBrowserUrl(builds);
			if (runtime != null && !isBrowserRuntimeUrl(runtime)) throw new Error(`Invalid runtime for ${key}`);
			const version = await this.save(key, GameVersion, { game, publisherVersion: release, runUrl: runtime, description: product.description },
				{ found: await this.em.findOne(GameVersion, { game: game.id, publisherVersion: release }), metadata: { builds, eula: json(product.eula) } });
			const eula = json<{ href?: string; version?: string }>(product.eula);
			if (eula.version && isDocumentUrl(eula.href)) {
				const agreementKey = `games/eula/${product.publisherID}:${eula.version}`;
				await this.save(agreementKey, EulaRevision, { publisher, version: eula.version, documentUrl: eula.href, title: 'End User License Agreement' },
					{ found: await this.em.findOne(EulaRevision, { publisher: publisher.id, version: eula.version }) });
			}
			if (version) await this.resources(product.productID, game, version, builds);
		}
	}

	private async resources(productId: string, game: Game, gameVersion: GameVersion, builds: Builds) {
		const save = async (id: string, resource: Omit<GameResource, 'id' | 'game' | 'gameVersion' | 'publishedAt'>) => {
			const key = `games/resource/${productId}:${id}`;
			if (!isDocumentUrl(resource.url)) {
				this.report(key, 'held', 'Resource requires a valid HTTPS URL');
				return;
			}
			await this.save(key, GameResource, { game, gameVersion, ...resource });
		};
		const fixed = [
			['install', 'Installation instructions', builds.installInstructions, 'document', 'license_holder'],
			['instructor-install', 'Instructor installation instructions', builds.installInstructions_instructor ?? builds.installInstructions_instrutor, 'document', 'instructor'],
			['video', 'Getting started', builds.getStartedVideo ?? builds.tutorial, 'video', 'license_holder'],
		] as const;
		for (const [sortOrder, [id, title, url, type, audience]] of fixed.entries()) {
			if (url) await save(id, { title, group: 'Getting started', url, type, audience, sortOrder });
		}
		for (const [audience, groups] of [['instructor', builds.resources?.instructor], ['license_holder', builds.resources?.student]] as const) {
			let sortOrder = fixed.length;
			for (const group of groups ?? []) {
				for (const item of group.contents ?? []) {
					if (!item.name || !item.url) continue;
					const groupName = group.name?.trim() || 'Resources';
					const id = hash([audience, groupName, item.name.trim()]).slice(0, 24);
					const type = /video/i.test(item.type ?? '') ? 'video' : /pdf|document/i.test(item.type ?? '') ? 'document' : 'link';
					await save(id, {
						title: item.name.trim(), description: item.description?.trim(), group: groupName,
						url: item.url, type, audience, sortOrder: sortOrder++ 
					});
				}
			}
		}
	}

	private async institutions(source: Source) {
		const existing = await this.em.find(Institution, {
			$or: [
				{ name: { $in: source.institutions.map(({ name }) => name.trim()) } },
				{ slug: { $in: source.institutions.flatMap(({ name }) => [slug(name), `${slug(name)}-${hash(name).slice(0, 10)}`]) } },
			]
		});
		const byName = new Map(existing.map((institution) => [institution.name, institution]));
		const bySlug = new Map(existing.map((institution) => [institution.slug, institution]));
		for (const row of source.institutions) {
			const name = row.name.trim();
			const institutionSlug = slug(row.name);
			const importedSlug = `${institutionSlug}-${hash(row.name).slice(0, 10)}`;
			await this.save(`institutions/institution/${row.name}`, Institution, { name, slug: importedSlug }, {
				found: byName.get(name) ?? bySlug.get(institutionSlug) ?? bySlug.get(importedSlug),
				metadata: { country: row.country, timeZone: row.timeZone },
			});
		}
	}

	private async classrooms(source: Source) {
		// Prime the identity map for classroom-only runs, where institution mappings already exist.
		const institutionIdList = this.mappedIdList(source.classrooms.map(row =>
			`institutions/institution/${this.manifest.classrooms?.[row.classID]?.institution ?? row.institution}`));
		await this.em.find(Institution, { id: { $in: institutionIdList } });
		const courseByInstitutionAndCode = new Map((await this.em.find(Course, { institution: { $in: institutionIdList } })).map((course) =>
			[JSON.stringify([course.institution.id, course.code]), course],
		));
		const sectionBySlug = new Map((await this.em.find(Section, {
			slug: { $in: source.classrooms.map(row => `triseum-section-${slug(row.classID)}`) },
		}, { populate: ['courseList'] })).map((section) =>
			[section.slug, section],
		));
		for (const row of source.classrooms) {
			const key = `classrooms/section/${row.classID}`;
			const review = this.manifest.classrooms?.[row.classID];
			const institutionName = review?.institution ?? row.institution;
			const institution = institutionName ? await this.lookup(`institutions/institution/${institutionName}`, Institution) : undefined;
			const name = (review?.courseName ?? row.courseName)?.trim();
			if (!institution || !name) {
				this.report(key, 'held', institution ? 'Missing course name' : 'Institution not mapped');
				continue;
			}
			const courseIdentity = review?.courseCode?.trim() || name.replace(/\s+/g, ' ').toLowerCase();
			const courseKey = `classrooms/course/${JSON.stringify([institutionName, courseIdentity])}`;
			const courseHash = hash(courseKey).slice(0, 12);
			const code = review?.courseCode?.trim() || `TRI-${courseHash}`;
			const course = await this.save(courseKey, Course, { institution, name, code, slug: `${slug(name)}-${courseHash}` },
				{ found: courseByInstitutionAndCode.get(JSON.stringify([institution.id, code])) });
			if (!course) {
				this.report(key, 'held', 'Course not mapped');
				continue;
			}
			await this.save(key, Section, {
				institution, name: [name, row.section, row.semester].filter(Boolean).join(' · '),
				code: `TRI-${row.classID}`, slug: `triseum-section-${slug(row.classID)}`, language: review?.language ?? 'en',
				courseList: [course] 
			}, {
				found: sectionBySlug.get(`triseum-section-${slug(row.classID)}`),
				metadata: { section: row.section, semester: row.semester, startDate: row.start_date, endDate: row.end_date } 
			});
		}
	}

	private async listings(source: Source) {
		const classes = new Map(source.classrooms.map((row) => [row.classID, row]));
		// Preload relationships and existing listing windows to avoid one query per assignment.
		const sectionIdList = this.mappedIdList(source.assignments.map(row => `classrooms/section/${row.classID}`));
		const versionIdList = this.mappedIdList(source.assignments.map(row => `games/version/${row.productID}`));
		await this.em.find(Section, { id: { $in: sectionIdList } }, { populate: ['courseList'] });
		await this.em.find(GameVersion, { id: { $in: versionIdList } });
		const listingsByAssignment = new Map<string, SectionGameListing[]>();
		const mappedIds = this.mappedIdList(source.assignments.map(row => `classrooms/listing/${row.classID}:${row.productID}`));
		const locked = new Map<string, SectionGameListing>();
		if (this.apply && mappedIds.length) {
			const lockedListings = await this.em.find(SectionGameListing, { id: { $in: mappedIds } }, {
				lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true, orderBy: { id: 'ASC' },
			});
			for (const listing of lockedListings) locked.set(listing.id!, listing);
		}
		for (const listing of await this.em.find(SectionGameListing, {
			revisionOf: null, section: { $in: sectionIdList }, gameVersion: { $in: versionIdList },
		})) {
			const key = `${listing.section.id}:${listing.gameVersion.id}`;
			const listings = listingsByAssignment.get(key) ?? [];
			listings.push(listing);
			listingsByAssignment.set(key, listings);
		}
		for (const assignment of source.assignments) {
			const { classID, productID } = assignment;
			const assignmentId = `${classID}:${productID}`;
			const key = `classrooms/listing/${assignmentId}`;
			const section = await this.lookup(`classrooms/section/${classID}`, Section);
			const gameVersion = await this.lookup(`games/version/${productID}`, GameVersion);
			if (!section || !gameVersion) {
				this.report(key, 'held', !section ? 'Section not mapped' : 'Version not mapped');
				continue;
			}
			const classroom = classes.get(classID);
			const reviewed = this.manifest.listings?.[assignmentId];
			const terms = reviewed ?? (classroom ? deriveListingTerms(classroom, assignment) : 'Classroom not found in source');
			if (typeof terms === 'string') {
				this.report(key, 'held', terms);
				continue;
			}
			if (!section.courseList.isInitialized()) await section.courseList.init();
			const course = section.courseList.getItems()[0];
			const startAt = new Date(terms.startAt);
			const endAt = new Date(terms.endAt);
			const licenseEndAt = terms.licenseEndAt ? new Date(terms.licenseEndAt) : null;
			const payor = terms.designatedPayor ?? legacyPayor(classroom?.designated_payor);
			const designatedPayor = payor === 'student' ? SectionGameListingDesignatedPayor.STUDENT : SectionGameListingDesignatedPayor.INSTITUTION;
			const money = (amount?: number) => amount == null ? null : Money.create({ currency: Currency.USD, minorUnitAmount: amount });
			const pricing = {
				designatedPayor, price: money(terms.studentMinorUnits), includedLicensePrice: money(terms.includedMinorUnits),
				additionalLicensePrice: money(terms.additionalMinorUnits), includedLicenseQuantity: terms.includedLicenseQuantity ?? null 
			};
			try {
				if (!course || !['student', 'institution'].includes(payor ?? '') || !(endAt > startAt)) throw new Error('Invalid course, payor, or date range');
				for (const amount of [terms.studentMinorUnits, terms.includedMinorUnits, terms.additionalMinorUnits, terms.includedLicenseQuantity]) {
					if (amount != null && (!Number.isSafeInteger(amount) || amount < 0 || amount > 2_147_483_647)) throw new Error('Invalid price or quantity');
				}
				if (reviewed) validateSectionGameListingPricing(pricing);
				validateSectionGameListingLicenseTerms({ startAt, licenseEndAt, licenseDurationDays: terms.licenseDurationDays });
			} catch (error) {
				this.report(key, 'held', error instanceof Error ? error.message : 'Invalid listing terms');
				continue;
			}
			const overlaps = (listingsByAssignment.get(`${section.id}:${gameVersion.id}`) ?? [])
				.filter((listing) => listing.startAt < endAt && listing.endAt > startAt);
			const mappingId = this.mappings.get(key)?.targetId ?? this.manifest.adopt?.[key];
			const found = overlaps[0];
			if (overlaps.length > 1 || (found && mappingId && found.id !== mappingId)) {
				this.report(key, 'held', 'Listing window overlaps an existing listing');
				continue;
			}
			await this.save(key, SectionGameListing, {
				section, course, gameVersion, language: section.language, courseType: course!.courseType,
				startAt, endAt, licenseEndAt, licenseDurationDays: terms.licenseDurationDays ?? null, ...pricing 
			}, {
				found,
				locked,
				metadata: reviewed ? undefined : {
					contractId: classroom?.contract_id, contractPricePerLicense: classroom?.price_per_license,
					contractQuantity: classroom?.num_of_licenses_sold, singleProductSkuPrice: assignment.single_product_sku_price,
					classroomStart: classroom?.start_date, classroomEnd: classroom?.end_date,
					classroomCreated: classroom?.created, classroomExpires: classroom?.expires,
				},
			});
		}
	}

}
