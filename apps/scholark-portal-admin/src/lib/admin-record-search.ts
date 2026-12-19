import {
	type AdminGame,
	type Course,
	getAdminGame,
	getAdminGameList,
	getCourse,
	getCourseList,
	getInstitution,
	getInstitutionList,
	getSection,
	getSectionList,
	type Institution,
	type Section,
} from './admin-api';

export const adminRecordKinds = ['institutions', 'courses', 'sections', 'games'] as const;
export type AdminRecordKind = typeof adminRecordKinds[number];

export const adminRecordLabels: Record<AdminRecordKind, string> = {
	institutions: 'Institutions',
	courses: 'Courses',
	sections: 'Sections',
	games: 'Games',
};

export type AdminRecord = { id: string; label: string; detail: string; path: string; section?: Section };

function institutionRecord(institution: Institution): AdminRecord {
	return { id: institution.id, label: institution.name, detail: institution.slug, path: `/institutions/${institution.id}` };
}

function sectionRecord(section: Section): AdminRecord {
	return {
		id: section.id, label: section.name, detail: `${section.institution.name} · ${section.code}`,
		path: `/sections/${section.id}`, section,
	};
}

function courseRecord(course: Course): AdminRecord {
	return { id: course.id, label: course.name, detail: `${course.institution.name} · ${course.code}`, path: `/courses/${course.id}` };
}

function gameRecord(game: AdminGame): AdminRecord {
	return { id: game.id, label: game.title, detail: game.publisher.name, path: `/games/${game.id}` };
}

export async function searchAdminRecords(
	kind: AdminRecordKind, query: string, limit: number, signal: AbortSignal, institutionId = '', activeOnly = false,
): Promise<{ records: AdminRecord[]; total: number }> {
	const status = activeOnly ? 'active' : '';
	switch (kind) {
		case 'institutions': {
			const result = await getInstitutionList(query, 0, status, signal, limit);
			return { records: result.institutionList.map(institutionRecord), total: result.totalItemCount };
		}
		case 'sections': {
			const result = await getSectionList(query, 0, status, institutionId, signal, limit);
			return { records: result.sectionList.map(sectionRecord), total: result.totalItemCount };
		}
		case 'courses': {
			const result = await getCourseList(query, 0, status, institutionId, signal, limit);
			return { records: result.courseList.map(courseRecord), total: result.totalItemCount };
		}
		case 'games': {
			const result = await getAdminGameList(query, 0, activeOnly ? 'published' : '', '', signal, limit);
			return { records: result.gameList.map(gameRecord), total: result.totalItemCount };
		}
	}
}

export async function getAdminRecord(kind: AdminRecordKind, id: string, signal: AbortSignal): Promise<AdminRecord> {
	switch (kind) {
		case 'institutions': return institutionRecord(await getInstitution(id, signal));
		case 'sections': return sectionRecord(await getSection(id, signal));
		case 'courses': return courseRecord(await getCourse(id, signal));
		case 'games': return gameRecord(await getAdminGame(id, signal));
	}
}
