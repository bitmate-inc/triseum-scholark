import {
	type AdminAccountUser,
	type AdminAcquisitionCode,
	type AdminGame,
	type AdminSupportTicket,
	type Course,
	getAdminAccountUser,
	getAdminAccountUserList,
	getAdminAcquisitionCode,
	getAdminAcquisitionCodeList,
	getAdminGame,
	getAdminGameList,
	getAdminSupportTicket,
	getAdminSupportTicketList,
	getCourse,
	getCourseList,
	getInstitution,
	getInstitutionList,
	getSection,
	getSectionList,
	type Institution,
	type Section,
} from './admin-api';

export const adminRecordKinds = ['institutions', 'courses', 'sections', 'games', 'users', 'support', 'acquisition-codes'] as const;
export type AdminRecordKind = typeof adminRecordKinds[number];

export const adminRecordLabels: Record<AdminRecordKind, string> = {
	institutions: 'Institutions',
	courses: 'Courses',
	sections: 'Sections',
	games: 'Games',
	users: 'Users',
	support: 'Support tickets',
	'acquisition-codes': 'Acquisition codes',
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

function userRecord(user: AdminAccountUser): AdminRecord {
	return { id: user.id, label: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email, detail: user.email, path: `/users/${user.id}` };
}

function ticketRecord(ticket: AdminSupportTicket): AdminRecord {
	return { id: ticket.id, label: ticket.subject, detail: `Ticket ${ticket.id.slice(0, 8)} · ${ticket.status.replaceAll('_', ' ')}`, path: `/support/${ticket.id}` };
}

function codeRecord(code: AdminAcquisitionCode): AdminRecord {
	return { id: code.id, label: `Code ending in ${code.codeSuffix}`, detail: [code.gameTitle, code.sectionName].filter(Boolean).join(' · '), path: `/acquisition-codes/${code.id}` };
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
		case 'users': {
			const result = await getAdminAccountUserList(query, 0, '', signal, limit);
			return { records: result.userList.map(userRecord), total: result.totalItemCount };
		}
		case 'support': {
			const result = await getAdminSupportTicketList({ q: query, limit, offset: 0 }, signal);
			return { records: result.itemList.map(ticketRecord), total: result.total };
		}
		case 'acquisition-codes': {
			const result = await getAdminAcquisitionCodeList(query, 0, institutionId, signal, '', limit);
			return { records: result.acquisitionCodeList.map(codeRecord), total: result.totalItemCount };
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
		case 'users': return userRecord(await getAdminAccountUser(id, signal));
		case 'support': return ticketRecord(await getAdminSupportTicket(id, signal));
		case 'acquisition-codes': return codeRecord(await getAdminAcquisitionCode(id, signal));
	}
}
