import { createConnection, type RowDataPacket } from 'mysql2/promise';

export type Product = RowDataPacket & {
	productID: string; publisherID: string; name: string; shortName: string;
	description: string | null; builds: unknown; eula: unknown;
};
export type InstitutionRow = RowDataPacket & { name: string; country: string | null; timeZone: string | null };
export type Classroom = RowDataPacket & {
	classID: string; institution: string | null; courseName: string | null; section: string | null;
	semester: string | null; start_date: string | null; end_date: string | null; designated_payor: string | null;
	created: string | null; expires: string | null; contract_id: string | null;
	price_per_license: string | null; num_of_licenses_sold: number | string | null;
	contract_classrooms: number | string; contract_products: number | string;
};
export type Assignment = RowDataPacket & { classID: string; productID: string; single_product_sku_price: string | null };
export type Source = {
	publishers: (RowDataPacket & { publisherID: string; name: string })[];
	products: Product[];
	institutions: InstitutionRow[];
	classrooms: Classroom[];
	assignments: Assignment[];
};
export type Domain = 'games' | 'institutions' | 'classrooms' | 'listings';

export const readClassroomsSql = `
	SELECT c.classID, i.name AS institution, c.courseName, c.section, c.semester,
	       c.start_date, c.end_date, c.created, c.expires, c.contract_id,
	       m.designated_payor, m.price_per_license, m.num_of_licenses_sold,
	       (SELECT COUNT(*) FROM userdb.classroom cc WHERE cc.contract_id = m.id) AS contract_classrooms,
	       (SELECT COUNT(DISTINCT cp.products_product_id) FROM mis.contracts_to_skus ck
	        JOIN mis.skus_to_products cp ON cp.skus_sku_id = ck.skus_sku_id WHERE ck.contracts_id = m.id) AS contract_products
	FROM userdb.classroom c LEFT JOIN mis.contracts m ON c.contract_id = m.id
	LEFT JOIN mis.institution i ON i.name = m.institution ORDER BY c.classID`;

export const readAssignmentsSql = `
	SELECT c.classID, p.productID,
	       CASE WHEN COUNT(DISTINCT CASE WHEN n.product_count = 1 AND UPPER(sku.sku_id) NOT LIKE 'PRE%' THEN sku.price END) = 1
	            THEN MIN(CASE WHEN n.product_count = 1 AND UPPER(sku.sku_id) NOT LIKE 'PRE%' THEN sku.price END) END AS single_product_sku_price
	FROM userdb.classroom c JOIN mis.contracts_to_skus k ON k.contracts_id = c.contract_id
	JOIN mis.skus_to_products s ON s.skus_sku_id = k.skus_sku_id
	JOIN userdb.products p ON p.productID = s.products_product_id
	LEFT JOIN mis.skus sku ON sku.sku_id = k.skus_sku_id
	JOIN (SELECT skus_sku_id, COUNT(DISTINCT products_product_id) AS product_count
	      FROM mis.skus_to_products GROUP BY skus_sku_id) n ON n.skus_sku_id = k.skus_sku_id
	GROUP BY c.classID, p.productID ORDER BY c.classID, p.productID`;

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
			classrooms: !only || only === 'classrooms' || only === 'listings' ? await read(readClassroomsSql) : [],
			assignments: !only || only === 'classrooms' || only === 'listings' ? await read(readAssignmentsSql) : [],
		};
	} finally {
		await connection.end();
	}
}
