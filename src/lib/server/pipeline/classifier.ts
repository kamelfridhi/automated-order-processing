import type { IncomingEmail } from '#lib/types/order.ts';

const ORDER_KEYWORDS = [
	'order',
	'purchase',
	'bestellung',
	'auftrag',
	'quantity',
	'menge',
	'article',
	'artikel'
];
const NON_ORDER_KEYWORDS = ['newsletter', 'unsubscribe', 'abmelden', 'webinar'];

/** Simulated classification: keyword rules stand in for an AI document classifier. */
export function isOrderRelated(email: IncomingEmail): boolean {
	const text = `${email.subject}\n${email.body}`.toLowerCase();

	if (NON_ORDER_KEYWORDS.some((keyword) => text.includes(keyword))) return false;
	return ORDER_KEYWORDS.some((keyword) => text.includes(keyword));
}
