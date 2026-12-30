export type AdminSortOptions = ReadonlyArray<readonly [value: string, label: string]>;

const nameSortOptions = [
	['', 'Name A–Z'],
	['name-desc', 'Name Z–A'],
] as const;

export const institutionSortOptions: AdminSortOptions = [
	...nameSortOptions,
	['status-asc', 'Status A–Z'],
	['status-desc', 'Status Z–A'],
	['created-desc', 'Newest added'],
	['created-asc', 'Oldest added'],
];

export const scopedCourseAndSectionSortOptions: AdminSortOptions = [
	...nameSortOptions,
	['code-asc', 'Code A–Z'],
	['code-desc', 'Code Z–A'],
];

export const courseAndSectionSortOptions: AdminSortOptions = [
	...scopedCourseAndSectionSortOptions,
	['institution-asc', 'Institution A–Z'],
];

export const gameAvailabilitySortOptions: AdminSortOptions = [
	['', 'Latest start date'],
	['start-asc', 'Earliest start date'],
	['end-desc', 'Latest end date'],
	['end-asc', 'Earliest end date'],
	['institution-asc', 'Institution A–Z'],
	['section-asc', 'Section A–Z'],
	['institution-desc', 'Institution Z–A'],
	['section-desc', 'Section Z–A'],
	['price-asc', 'Lowest price'],
	['price-desc', 'Highest price'],
];

export const sectionGameSortOptions: AdminSortOptions = [
	...gameAvailabilitySortOptions,
	['game-asc', 'Game A–Z'],
	['game-desc', 'Game Z–A'],
];

export const scopedSectionGameSortOptions: AdminSortOptions = sectionGameSortOptions.filter(
	([value]) => !value.startsWith('institution-') && !value.startsWith('section-'),
);

export function getAdminSort(value: string | null, options: AdminSortOptions): string {
	return value && options.some(([option]) => option === value) ? value : '';
}

const sortLabels = {
	name: ['Name A–Z', 'Name Z–A'],
	game: ['Game A–Z', 'Game Z–A'],
	publisher: ['Publisher A–Z', 'Publisher Z–A'],
	account: ['Unlinked first', 'Linked first'],
	email: ['Email A–Z', 'Email Z–A'],
	status: ['Status A–Z', 'Status Z–A'],
	type: ['Type A–Z', 'Type Z–A'],
	suffix: ['Code ending A–Z', 'Code ending Z–A'],
	expiry: ['Earliest expiry', 'Latest expiry'],
	issued: ['Oldest issued', 'Newest issued'],
	redeemed: ['Fewest redemptions', 'Most redemptions'],
	created: ['Oldest added', 'Newest added'],
	publication: ['Earliest publication', 'Latest publication'],
	start: ['Earliest start', 'Latest start'],
	end: ['Earliest end', 'Latest end'],
	recorded: ['Oldest recorded', 'Newest recorded'],
	method: ['Method A–Z', 'Method Z–A'],
	amount: ['Lowest amount', 'Highest amount'],
	activity: ['Oldest activity', 'Latest activity'],
	urgency: ['Lowest urgency', 'Highest urgency'],
} as const;

export type SortField = keyof typeof sortLabels;

export function directorySortOptions(...fields: SortField[]): AdminSortOptions {
	return fields.flatMap((field) => [
		[field + '-asc', sortLabels[field][0]] as const,
		[field + '-desc', sortLabels[field][1]] as const,
	]);
}
