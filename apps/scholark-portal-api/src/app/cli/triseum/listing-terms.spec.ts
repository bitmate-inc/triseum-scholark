import { deriveListingTerms } from './listing-terms';
import type { Assignment, Classroom } from './source';

function classroom(input: Partial<Omit<Classroom, 'constructor'>> = {}): Classroom {
	return {
		start_date: '2021-08-31',
		end_date: '2021-12-15',
		designated_payor: 'Student',
		price_per_license: '14.95',
		...input,
	} as Classroom;
}

const assignment = { single_product_sku_price: '9.99' } as Assignment;

describe(deriveListingTerms.name, () => {
	it('uses contract pricing and ends the license with the classroom', () => {
		expect(deriveListingTerms(classroom(), assignment)).toEqual({
			designatedPayor: 'student', studentMinorUnits: 1495,
			startAt: '2021-08-31T00:00:00.000Z', endAt: '2021-12-15T00:00:00.000Z',
			licenseEndAt: '2021-12-15T00:00:00.000Z',
		});
	});

	it('uses dates from the classroom row as fallbacks and its uniquely priced SKU when needed', () => {
		const row = classroom({
			start_date: null, end_date: null, created: '2021-08-31 16:30:59', expires: '2021-12-15',
			price_per_license: null,
		});
		expect(deriveListingTerms(row, assignment)).toMatchObject({
			startAt: '2021-08-31T00:00:00.000Z', licenseEndAt: '2021-12-15T00:00:00.000Z', studentMinorUnits: 999,
		});
		expect(deriveListingTerms({ ...row, expires: null }, assignment)).toBe('Classroom has no complete availability window');
		expect(deriveListingTerms({ ...row, designated_payor: null }, assignment)).toBe('Contract has no recognized designated payor');
	});

	it('keeps explicit zero pricing and leaves an unknown price unset', () => {
		expect(deriveListingTerms(classroom({ price_per_license: '0.00' }), assignment)).toMatchObject({ studentMinorUnits: 0 });
		expect(deriveListingTerms(classroom({ price_per_license: null }),
			{ ...assignment, single_product_sku_price: null })).toMatchObject({ studentMinorUnits: undefined });
	});

	it('prices a dedicated institutional package and leaves shared quantities for review', () => {
		const row = classroom({
			designated_payor: 'Institutional', num_of_licenses_sold: '40', contract_classrooms: 1, contract_products: 1,
		});
		expect(deriveListingTerms(row, assignment)).toMatchObject({
			designatedPayor: 'institution', includedLicenseQuantity: 40, includedMinorUnits: 59800, additionalMinorUnits: 1495,
		});
		const shared = deriveListingTerms({ ...row, contract_products: 2 }, assignment);
		expect(shared).toMatchObject({ designatedPayor: 'institution', additionalMinorUnits: 1495 });
		expect(shared).not.toHaveProperty('includedMinorUnits');
		expect(shared).not.toHaveProperty('includedLicenseQuantity');
	});
});
