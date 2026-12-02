export const adminListingStates = ['draft', 'scheduled', 'active', 'expiring', 'expired'] as const;

export type AdminListingState = typeof adminListingStates[number];

export function adminListingStateFilter(state: AdminListingState, now = new Date()) {
	const expirationHorizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
	switch (state) {
		case 'draft':
			return { publishedAt: null };
		case 'scheduled':
			return { $or: [{ publishedAt: { $gt: now } }, { publishedAt: { $ne: null }, startAt: { $gt: now }, $or: [{ endAt: null }, { endAt: { $gt: now } }] }] };
		case 'expired':
			return { publishedAt: { $lte: now }, endAt: { $lte: now } };
		case 'active':
			return { publishedAt: { $lte: now }, startAt: { $lte: now }, $or: [{ endAt: null }, { endAt: { $gt: now } }] };
		case 'expiring':
			return { publishedAt: { $lte: now }, startAt: { $lte: now }, endAt: { $gt: now, $lte: expirationHorizon } };
	}
}
