import { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { Game } from '../../game/model/game.entity';
import { GameVersion } from '../../game/model/game.version.entity';
import { PublicGameListing } from '../../game/model/public.game.listing.entity';
import { getAdminListingAvailability } from './admin.section.game.availability';

describe('admin listing availability', () => {
	const now = new Date('2026-03-10T12:00:00Z');
	const startAt = new Date('2026-03-01T00:00:00Z');
	const endAt = new Date('2026-03-31T23:59:59Z');

	function version() {
		return Object.assign(new GameVersion(), {
			game: Object.assign(new Game(), { publishedAt: startAt }),
			publishedAt: startAt,
			runUrl: 'https://example.test/play',
		});
	}

	it('treats a closed draft as closed and uses the fixed license cutoff for section listings', () => {
		const listing = Object.assign(new SectionGameListing(), {
			startAt, endAt, licenseEndAt: now, gameVersion: version(),
		});

		expect(getAdminListingAvailability(listing, now)).toEqual({ state: 'closed', reason: 'license_cutoff' });
	});

	it('preserves a future draft and distinguishes it from a scheduled publication', () => {
		const listing = Object.assign(new SectionGameListing(), { startAt: endAt, gameVersion: version() });
		expect(getAdminListingAvailability(listing, now).state).toBe('draft');

		listing.publishedAt = now;
		expect(getAdminListingAvailability(listing, now).state).toBe('scheduled');
	});

	it('reports disabled public offers and versions without a browser runtime', () => {
		const gameVersion = version();
		const listing = Object.assign(new PublicGameListing(), { startAt, endAt, gameVersion, publishedAt: startAt, isAvailable: false });
		expect(getAdminListingAvailability(listing, now)).toEqual({ state: 'blocked', reason: 'listing_disabled' });

		listing.isAvailable = true;
		gameVersion.runUrl = ' ';
		expect(getAdminListingAvailability(listing, now)).toEqual({ state: 'blocked', reason: 'runtime_missing' });
	});

	it('includes the UTC support-through day and reports the reason after it ends', () => {
		const gameVersion = version();
		const listing = Object.assign(new PublicGameListing(), { startAt, endAt, gameVersion, publishedAt: startAt });
		gameVersion.supportedUntil = '2026-03-10';

		expect(getAdminListingAvailability(listing, now).state).toBe('live');
		expect(getAdminListingAvailability(listing, new Date('2026-03-11T00:00:00Z'))).toEqual({ state: 'blocked', reason: 'support_ended' });
	});
});
