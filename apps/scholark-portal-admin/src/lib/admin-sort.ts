export type AdminSortOptions = ReadonlyArray<readonly [value: string, label: string]>;

const nameSortOptions = [
	['', 'Name A–Z'],
	['name-desc', 'Name Z–A'],
] as const;

export const institutionSortOptions: AdminSortOptions = [
	...nameSortOptions,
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
];

export const sectionGameSortOptions: AdminSortOptions = [
	...gameAvailabilitySortOptions,
	['game-asc', 'Game A–Z'],
	['game-desc', 'Game Z–A'],
];

export const scopedSectionGameSortOptions: AdminSortOptions = sectionGameSortOptions.filter(
	([value]) => value !== 'institution-asc' && value !== 'section-asc',
);

export function getAdminSort(value: string | null, options: AdminSortOptions): string {
	return value && options.some(([option]) => option === value) ? value : '';
}
