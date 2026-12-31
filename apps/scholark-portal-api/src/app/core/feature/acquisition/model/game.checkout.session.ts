import type Stripe from 'stripe';

import type { GamePaymentAttempt } from './game.payment.attempt.entity';

export function isArchivedCheckout(attempt: GamePaymentAttempt): boolean {
	return Boolean(attempt.sectionGameListing?.revisionOf || attempt.publicListing?.revisionOf);
}

export function assertCheckoutMatchesAttempt(session: Stripe.Checkout.Session, attempt: GamePaymentAttempt): void {
	if (!session.id || (attempt.stripeCheckoutSessionId && attempt.stripeCheckoutSessionId !== session.id)) {
		throw new Error('Stripe Checkout session does not match the payment attempt');
	}
	const listing = attempt.sectionGameListing ?? attempt.publicListing;
	const listingId = listing?.revisionOf ?? listing?.id;
	const metadata = session.metadata;
	if (!listingId || !metadata || metadata.attemptId !== attempt.id
		|| metadata.userId !== attempt.user.id
		|| session.client_reference_id !== attempt.user.id
		|| metadata.purchaseType !== (attempt.sectionGameListing ? 'section' : 'public')
		|| metadata.listingId !== listingId
		|| (metadata.sectionGameListingId ?? '') !== (attempt.sectionGameListing ? listingId : '')) {
		throw new Error('Stripe Checkout metadata does not match the payment attempt');
	}
	if (session.amount_total !== attempt.price.minorUnitAmount
		|| session.currency !== attempt.price.currency.toLowerCase()) {
		throw new Error('Stripe Checkout amount does not match the payment attempt');
	}
}

export function checkoutPaymentIntentId(session: Stripe.Checkout.Session): string | undefined {
	return typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
}

export function isCheckoutPaid(session: Stripe.Checkout.Session): boolean {
	// Older zero-price checkouts can still complete after positive pricing is enforced.
	return session.payment_status === 'paid' || (session.payment_status === 'no_payment_required'
		&& session.status === 'complete' && session.amount_total === 0);
}
