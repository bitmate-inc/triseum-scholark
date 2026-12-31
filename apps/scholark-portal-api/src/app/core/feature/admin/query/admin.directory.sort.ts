import { raw } from '@mikro-orm/core';

import type { OrderByDto } from '../../../../../lib/entity/query/query.dto';

// Only these application-owned fields and expressions can enter an ORDER BY.
const fields = {
	publisher: {
		name: ['publisher.name'],
	},
	game: {
		name: ['game.title'],
		publisher: ['publisher.name'],
		publication: ['game.publishedAt'],
	},
	instructor: {
		name: ['instructor.name'],
		account: 'exists (select 1 from instructor_user iu where iu.instructor_id = "instructor".id)',
	},
	taxonomy: {
		name: ['taxonomyTerm.label'],
		type: ['taxonomyTerm.type'],
	},
	user: {
		name: ['user.firstName', 'user.lastName'],
		email: ['user.email'],
		status: ['user.status'],
		created: ['user.createdAt'],
	},
	acquisitionCode: {
		suffix: ['acquisitionCode.codeSuffix'],
		status: `case
			when "acquisitionCode".recipient_email_digest is not null and exists (
				select 1 from acquisition_code_redemption r where r.acquisition_code_id = "acquisitionCode".id
			) then 3
			when "acquisitionCode".revoked_at is not null then 2
			when "acquisitionCode".expires_at <= now() then 1 else 0 end`,
		issued: ['acquisitionCode.createdAt'],
		expiry: ['acquisitionCode.expiresAt'],
		redeemed: '(select count(*) from acquisition_code_redemption r where r.acquisition_code_id = "acquisitionCode".id)',
	},
	gameListing: {
		game: ['game.title'],
		publication: ['listing.publishedAt'],
		start: ['listing.startAt'],
		end: ['listing.endAt'],
	},
	acquisition: {
		recorded: ['acquisition.createdAt'],
		game: ['game.title'],
		amount: ['acquisition.price_minor_unit_amount'],
		method: ['acquisition.mechanism'],
	},
	paymentAttempt: {
		recorded: ['paymentAttempt.createdAt'],
		game: 'coalesce("publicGame".title, "sectionGameListingTitle".title)',
		amount: ['paymentAttempt.price_minor_unit_amount'],
		status: ['paymentAttempt.status'],
	},
	license: {
		recorded: ['gameLicense.createdAt'],
		game: ['game.title'],
		start: ['gameLicense.startAt'],
		end: ['gameLicense.endAt'],
	},
} as const;

type Directory = keyof typeof fields;
export type AdminSort<D extends Directory> = `${keyof (typeof fields)[D] & string}-${'asc' | 'desc'}`;

export function adminSortKeys(directory: Directory) {
	return Object.keys(fields[directory]).flatMap((key) => [`${key}-asc`, `${key}-desc`]);
}

export function adminOrderBy<D extends Directory>(directory: D, sort?: AdminSort<D>): OrderByDto | undefined {
	if (!sort) return undefined;
	const [key, direction] = sort.split('-');
	const options = fields[directory];
	if (!Object.hasOwn(options, key) || (direction !== 'asc' && direction !== 'desc')) return undefined;
	const columns = options[key as keyof typeof options] as readonly string[] | string;
	if (typeof columns === 'string') return { [raw(columns)]: direction };
	return Object.fromEntries(columns.map((column) => [column, direction]));
}
