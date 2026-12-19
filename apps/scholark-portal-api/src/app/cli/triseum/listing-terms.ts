import type { Assignment, Classroom } from './source';

export type ListingTerms = {
	startAt: string; endAt: string; licenseEndAt?: string; licenseDurationDays?: number;
	designatedPayor?: 'student' | 'institution'; studentMinorUnits?: number;
	includedMinorUnits?: number; additionalMinorUnits?: number; includedLicenseQuantity?: number;
};

export function legacyPayor(value: string | null | undefined): ListingTerms['designatedPayor'] {
	switch (value?.trim().toLowerCase()) {
		case 'student': return 'student';
		case 'institutional': return 'institution';
		default: return undefined;
	}
}

function calendarDate(value: string | null | undefined): string | undefined {
	const day = value?.trim().slice(0, 10);
	if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000-')) return;
	const date = new Date(`${day}T00:00:00.000Z`);
	return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? date.toISOString() : undefined;
}

const maxMinorUnits = 2_147_483_647;

function usdMinorUnits(value: string | number | null | undefined): number | undefined {
	if (value == null || !/^\d+(?:\.\d{1,2})?$/.test(String(value))) return;
	const [dollars, cents] = String(value).split('.');
	const minorUnits = Number(dollars) * 100 + Number((cents ?? '').padEnd(2, '0'));
	return minorUnits <= maxMinorUnits ? minorUnits : undefined;
}

export function deriveListingTerms(classroom: Classroom, assignment: Assignment): ListingTerms | string {
	const designatedPayor = legacyPayor(classroom.designated_payor);
	if (!designatedPayor) return 'Contract has no recognized designated payor';
	const startAt = calendarDate(classroom.start_date) ?? calendarDate(classroom.created);
	const endAt = calendarDate(classroom.end_date) ?? calendarDate(classroom.expires);
	if (!startAt || !endAt) return 'Classroom has no complete availability window';
	if (endAt <= startAt) return 'Classroom availability ends on or before its start';

	const terms: ListingTerms = { startAt, endAt, licenseEndAt: endAt, designatedPayor };
	const contractPrice = usdMinorUnits(classroom.price_per_license);
	if (designatedPayor === 'student') {
		return { ...terms, studentMinorUnits: contractPrice ?? usdMinorUnits(assignment.single_product_sku_price) };
	}

	const quantity = Number(classroom.num_of_licenses_sold);
	const hasDedicatedPackage = Number(classroom.contract_classrooms) === 1 && Number(classroom.contract_products) === 1;
	const packagePrice = contractPrice === undefined ? undefined : contractPrice * quantity;
	// Shared packages require allocation before publishing. Retain the contract's unit rate in the draft.
	return {
		...terms,
		additionalMinorUnits: contractPrice,
		...(hasDedicatedPackage && Number.isInteger(quantity) && quantity > 0 && quantity <= maxMinorUnits
			&& packagePrice !== undefined && packagePrice <= maxMinorUnits
			? { includedLicenseQuantity: quantity, includedMinorUnits: packagePrice }
			: {}),
	};
}
