import {
	describe,
	expect,
	it,
} from '@jest/globals';

import { parseCorsOrigin } from './server';

describe(parseCorsOrigin.name, () => {
	it('disables cross-origin access when the value is blank', () => {
		expect(parseCorsOrigin('')).toBe(false);
	});

	it('disables cross-origin access when the value is undefined', () => {
		expect(parseCorsOrigin()).toBe(false);
	});

	it('allows any origin when explicitly enabled', () => {
		expect(parseCorsOrigin(undefined, true)).toBe(true);
	});

	it('returns a trimmed list of configured origins', () => {
		expect(parseCorsOrigin('http://localhost:3000, http://localhost:3002')).toEqual([
			'http://localhost:3000',
			'http://localhost:3002',
		]);
	});
});