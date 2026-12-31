import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { MikroORM } from '@mikro-orm/postgresql';
import {
	Command,
	CommandRunner,
	Option
} from 'nest-commander';

import { createConfig } from '../../../config/mikro-orm';
import { type ImportManifest, TriseumImporter } from './importer';
import { type Domain, readTriseumSource } from './source';

const loadEntity = createRequire(__filename);

type Options = { apply?: boolean; dryRun?: boolean; manifest?: string; only?: Domain };

@Command({ name: 'triseum:import', description: 'Preview or apply the legacy Triseum catalog import' })
export class ImportTriseumCli extends CommandRunner {

	@Option({ flags: '--apply', description: 'Write the proposed changes to Scholark' })
	parseApply() { return true; }

	@Option({ flags: '--dry-run', description: 'Report changes without writing (default)' })
	parseDryRun() { return true; }

	@Option({ flags: '--only <domain>', choices: ['games', 'institutions', 'classrooms', 'listings'] })
	parseOnly(value: Domain) { return value; }

	@Option({ flags: '--manifest <path>', description: 'Reviewed JSON mappings, runtimes, and listing terms' })
	parseManifest(value: string) { return value; }

	async run(_args: string[], options: Options = {}): Promise<void> {
		if (options.apply && options.dryRun) throw new Error('Choose either --apply or --dry-run');
		const uri = process.env.TRISEUM_READONLY_DATABASE_URL;
		if (!uri || !process.env.MIKRO_ORM_DATABASE_URL) throw new Error('Set TRISEUM_READONLY_DATABASE_URL and MIKRO_ORM_DATABASE_URL');
		const manifest: ImportManifest = options.manifest ? JSON.parse(await readFile(options.manifest, 'utf8')) : {};
		const startedAt = Date.now();
		const source = await readTriseumSource(uri, options.only);
		const sourceReadMs = Date.now() - startedAt;
		const orm = await MikroORM.init({ ...createConfig(), preferTs: true, dynamicImportProvider: async (specifier) => loadEntity(specifier.startsWith('file:') ? fileURLToPath(specifier) : specifier) });
		try {
			const report = await orm.em.fork().transactional((em) =>
				new TriseumImporter(em, manifest, options.apply === true).run(source, options.only),
			);
			process.stdout.write(JSON.stringify({ ...report, sourceReadMs, totalMs: Date.now() - startedAt }, null, 2) + '\n');
		} finally {
			await orm.close();
		}
	}

}
