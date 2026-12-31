import { MikroORM } from '@mikro-orm/postgresql';

import { type ImportManifest, TriseumImporter } from '../src/app/cli/triseum/importer';
import type { Source } from '../src/app/cli/triseum/source';
import loadConfig from '../src/mikro-orm.config';

it('previews, applies and reruns the same classroom assignment without touching unrelated rows', async () => {
	const orm = await MikroORM.init(await loadConfig());
	const em = orm.em.fork();
	const id = crypto.randomUUID();
	const school = 'School ' + id;
	const game = 'Game ' + id;
	const source = {
		institutions: [{ name: school }],
		publishers: [{ name: 'Publisher ' + id, publisherID: id }],
		products: [{ publisherID: id, productID: id, shortName: game, name: game + ' v1', builds: {}, eula: {} }],
		classrooms: [{ classID: id, institution: school, courseName: 'Algebra', section: 'A' }],
		assignments: [{ classID: id, productID: id }],
	} as unknown as Source;
	const manifest: ImportManifest = {
		listings: {
			[`${id}:${id}`]: {
				startAt: '2026-01-01', endAt: '2026-12-31', licenseDurationDays: 120,
				designatedPayor: 'student', studentMinorUnits: 500,
			},
		},
	};

	try {
		await em.begin();
		const preview = await new TriseumImporter(em, manifest, false).run(source);
		expect(preview.counts.listing).toEqual({ created: 1 });
		em.clear();
		const applied = await new TriseumImporter(em, manifest, true).run(source);
		expect(applied.counts.listing).toEqual({ created: 1 });
		em.clear();
		const repeated = await new TriseumImporter(em, manifest, true).run(source, 'listings');
		expect(repeated.records).toContainEqual(expect.objectContaining({
			key: `classrooms/listing/${id}:${id}`, status: 'unchanged',
		}));
	} finally {
		if (em.isInTransaction()) await em.rollback();
		await orm.close();
	}
});
