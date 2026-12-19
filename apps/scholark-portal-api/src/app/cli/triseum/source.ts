import { createConnection, type RowDataPacket } from 'mysql2/promise';

export type Product = RowDataPacket & {
	productID: string; publisherID: string; name: string; shortName: string;
	description: string | null; builds: unknown; eula: unknown;
};
export type InstitutionRow = RowDataPacket & { name: string; country: string | null; timeZone: string | null };
export type Classroom = RowDataPacket & {
	classID: string; institution: string | null; courseName: string | null; section: string | null;
	semester: string | null; start_date: string | null; end_date: string | null; designated_payor: string | null;
};
export type Assignment = RowDataPacket & { classID: string; productID: string };
export type Source = {
	publishers: (RowDataPacket & { publisherID: string; name: string })[];
	products: Product[];
	institutions: InstitutionRow[];
	classrooms: Classroom[];
	assignments: Assignment[];
};
export type Domain = 'games' | 'institutions' | 'classrooms';

export async function readTriseumSource(uri: string, only?: Domain): Promise<Source> {
	const connection = await createConnection({ uri, dateStrings: true, multipleStatements: false });
	try {
		await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
		await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
		const read = async <T extends RowDataPacket>(sql: string): Promise<T[]> => (await connection.query<T[]>(sql))[0];
		return {
			publishers: !only || only === 'games' ? await read('SELECT publisherID, publisherName AS name FROM userdb.publishers ORDER BY publisherID') : [],
			products: !only || only === 'games' ? await read('SELECT productID, publisherID, name, shortName, description, builds, eula FROM userdb.products ORDER BY productID') : [],
			institutions: !only || only === 'institutions' ? await read('SELECT name, country, timeZone FROM mis.institution ORDER BY name') : [],
			classrooms: !only || only === 'classrooms' ? await read(`
				SELECT c.classID, i.name AS institution, c.courseName, c.section, c.semester,
				       c.start_date, c.end_date, m.designated_payor
				FROM userdb.classroom c LEFT JOIN mis.contracts m ON c.contract_id = m.id
				LEFT JOIN mis.institution i ON i.name = m.institution ORDER BY c.classID`) : [],
			assignments: !only || only === 'classrooms' ? await read(`
				SELECT DISTINCT c.classID, p.productID
				FROM userdb.classroom c JOIN mis.contracts_to_skus k ON k.contracts_id = c.contract_id
				JOIN mis.skus_to_products s ON s.skus_sku_id = k.skus_sku_id
				JOIN userdb.products p ON p.productID = s.products_product_id ORDER BY c.classID, p.productID`) : [],
		};
	} finally {
		await connection.end();
	}
}
