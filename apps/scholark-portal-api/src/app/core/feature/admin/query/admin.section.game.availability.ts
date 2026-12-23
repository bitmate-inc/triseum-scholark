import type { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { PublicGameListing } from '../../game/model/public.game.listing.entity';

export const adminSectionGameAvailabilityStates = ['draft', 'scheduled', 'live', 'closed', 'blocked'] as const;
export type AdminSectionGameAvailability = typeof adminSectionGameAvailabilityStates[number];

type Listing = PublicGameListing | SectionGameListing;
type Rule = {
	state: Exclude<AdminSectionGameAvailability, 'live'>;
	reason?: string;
	matches: (listing: Listing, now: Date) => boolean;
	sql: (alias: string, isPublic: boolean) => string;
};

const rules: Rule[] = [
	{
		state: 'closed', reason: 'listing_ended', matches: (listing, now) => Boolean(listing.endAt && listing.endAt <= now),
		sql: (alias) => `${alias}.end_at <= now()`
	},
	{
		state: 'closed', reason: 'license_cutoff', matches: (listing, now) => !(listing instanceof PublicGameListing) && Boolean(listing.licenseEndAt && listing.licenseEndAt <= now),
		sql: (alias, isPublic) => isPublic ? 'false' : `${alias}.license_end_at <= now()`
	},
	{ state: 'draft', matches: (listing) => !listing.publishedAt, sql: (alias) => `${alias}.published_at IS NULL` },
	{
		state: 'scheduled', matches: (listing, now) => Boolean((listing.publishedAt && listing.publishedAt > now) || (listing.startAt && listing.startAt > now)),
		sql: (alias) => `${alias}.published_at > now() OR ${alias}.start_at > now()`
	},
	{
		state: 'blocked', reason: 'listing_disabled', matches: (listing) => listing instanceof PublicGameListing && !listing.isAvailable,
		sql: (alias, isPublic) => isPublic ? `${alias}.is_available = false` : 'false'
	},
	{
		state: 'blocked', reason: 'game_unpublished', matches: ({ gameVersion }, now) => !gameVersion.game.publishedAt || gameVersion.game.publishedAt > now,
		sql: () => 'game.published_at IS NULL OR game.published_at > now()'
	},
	{
		state: 'blocked', reason: 'version_unpublished', matches: ({ gameVersion }, now) => !gameVersion.publishedAt || gameVersion.publishedAt > now,
		sql: () => '"gameVersion".published_at IS NULL OR "gameVersion".published_at > now()'
	},
	{
		state: 'blocked', reason: 'runtime_missing', matches: ({ gameVersion }) => !gameVersion.runUrl?.trim(),
		sql: () => `NULLIF(TRIM("gameVersion".run_url), '') IS NULL`
	},
	{
		state: 'blocked', reason: 'support_ended', matches: ({ gameVersion }, now) => Boolean(gameVersion.supportedUntil && gameVersion.supportedUntil < now.toISOString().slice(0, 10)),
		sql: () => `"gameVersion".supported_until < (now() AT TIME ZONE 'UTC')::date`
	},
];

export function getAdminListingAvailability(listing: Listing, now = new Date()): { state: AdminSectionGameAvailability; reason?: string } {
	const rule = rules.find(({ matches }) => matches(listing, now));
	return rule ? { state: rule.state, reason: rule.reason } : { state: 'live' };
}

export function adminListingAvailabilitySql(alias: string, isPublic = false): string {
	const cases = rules.map(({ state, sql }) => `WHEN ${sql(alias, isPublic)} THEN '${state}'`);
	return `CASE ${cases.join(' ')} ELSE 'live' END`;
}

export const adminSectionGameAvailabilitySql = adminListingAvailabilitySql('"sectionGameListing"');
