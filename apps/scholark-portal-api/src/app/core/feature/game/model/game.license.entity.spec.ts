import { GameLicense } from './game.license.entity';

it.each(['2026-03-28T12:00:00+01:00', '2026-10-24T12:00:00+02:00'])(
	'keeps one license day at 24 hours across the clock change at %s',
	(timestamp) => {
		const startAt = new Date(timestamp);
		const license = GameLicense.createForDuration(1, {}, startAt);
		expect(license.endAt.getTime() - startAt.getTime()).toBe(86_400_000);
	},
);
