import { EntityManager, MikroORM } from '@mikro-orm/postgresql';

import { progressProjectionSql } from '../src/app/core/feature/education/query/get.progress.snapshots';
import loadConfig from '../src/mikro-orm.config';

describe('Progress projection (e2e)', () => {
	it('counts distinct top-level wins and preserves summary and compatibility precedence', async () => {
		const orm = await MikroORM.init(await loadConfig());
		try {
			const manager = orm.em.fork() as EntityManager;
			const rowList = await manager.execute<{ state: string; completion: string | null }[]>(`
				SELECT projection.state, metric.completion
				FROM (VALUES
					(1, NULL, NULL, NULL::jsonb),
					(2, 2, 2, '{"summary":{"completed":true}}'),
					(3, 3, 1, '{"summary":{"completionPercent":54,"completed":true}}'),
					(4, 4, 1, '{"summary":{"completed":true}}'),
					(5, 5, 1, '{"sectionList":[]}'),
					(6, 6, 1, '{"summary":{"completed":false}}'),
					(7, 7, 1, '{"sectionList":[
						{"sectionIndex":"0","completed":true},
						{"sectionIndex":"0","completed":true},
						{"sectionIndex":"0.0","completed":true},
						{"sectionIndex":"1","completed":false},
						{"sectionIndex":"2","completed":true}
					]}'),
					(8, 8, 1, '{"sectionList":[{"sectionIndex":"0","completed":true},{"sectionIndex":"1","completed":true}]}')
				) AS progress(position, game_license_id, schema_version, content)
				CROSS JOIN (VALUES ('{"schemaVersion":1,"sectionList":[
					{"sectionIndex":"0"},{"sectionIndex":"0.0"},{"sectionIndex":"1"}
				]}'::jsonb)) AS version(progress_structure)
				${progressProjectionSql}
				ORDER BY progress.position
			`);
			expect(rowList.map(({ state, completion }) => [state, completion === null ? null : Number(completion)])).toEqual([
				['unreported', null],
				['incompatible', null],
				['incomplete', 54],
				['complete', 100],
				['unknown', null],
				['incomplete', null],
				['incomplete', 50],
				['complete', 100],
			]);
		} finally {
			await orm.close();
		}
	});
});
