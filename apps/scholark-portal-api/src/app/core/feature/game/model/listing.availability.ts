import type { SectionGameListing } from '../../education/model/section.game.listing.entity';
import { isGameVersionSupported } from './game.version.entity';
import { PublicGameListing } from './public.game.listing.entity';

export const listingAvailabilityStates = ['draft', 'scheduled', 'live', 'closed', 'blocked'] as const;
export type ListingAvailability = typeof listingAvailabilityStates[number];

type Listing = PublicGameListing | SectionGameListing;
type Rule = {
	state: Exclude<ListingAvailability, 'live'>;
	reason?: string;
	matches: (listing: Listing, now: Date) => boolean;
	sql: (alias: string, isPublic: boolean) => string;
};

const ruleList: Rule[] = [
	{
		state: 'blocked', reason: 'archived', matches: (listing) => Boolean(listing.revisionOf),
		sql: (alias) => `${alias}.revision_of IS NOT NULL`
	},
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
		state: 'blocked', reason: 'customization_unpublished',
		matches: (listing, now) => !(listing instanceof PublicGameListing) && Boolean(listing.customization && !listing.customization.isPublished(now)),
		sql: (alias, isPublic) => isPublic ? 'false' : `${alias}.customization_id IS NOT NULL AND (customization.published_at IS NULL OR customization.published_at > now())`
	},
	{
		state: 'blocked', reason: 'support_ended', matches: ({ gameVersion }, now) => !isGameVersionSupported(gameVersion, now),
		sql: () => `"gameVersion".supported_until < (now() AT TIME ZONE 'UTC')::date`
	},
];

export function getListingAvailability(listing: Listing, now = new Date(), allowArchived = false): { state: ListingAvailability; reason?: string } {
	const rule = ruleList.find(({ matches, reason }) => !(allowArchived && reason === 'archived') && matches(listing, now));
	return rule ? { state: rule.state, reason: rule.reason } : { state: 'live' };
}

export function listingAvailabilitySql(alias: string, isPublic = false, allowArchived = false): string {
	const caseList = ruleList
		.filter(({ reason }) => !(allowArchived && reason === 'archived'))
		.map(({ state, sql }) => `WHEN ${sql(alias, isPublic)} THEN '${state}'`);
	return `CASE ${caseList.join(' ')} ELSE 'live' END`;
}
