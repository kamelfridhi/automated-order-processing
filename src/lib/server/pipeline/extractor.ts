import type { IncomingEmail, OrderData } from '#lib/types/order.ts';

export type ExtractionResult = { ok: true; data: OrderData } | { ok: false; reason: string };

const FIELD_PATTERNS: Record<keyof OrderData, RegExp> = {
	customerName: /^\s*(customer|company|kunde|firma)\s*:\s*(.+)$/im,
	articleNumber: /^\s*(article(\s*(no|number))?|artikel(nummer)?|sku)\.?\s*:\s*(.+)$/im,
	quantity: /^\s*(quantity|qty|menge)\s*:\s*(.+)$/im,
	deliveryDate: /^\s*(delivery\s*date|liefertermin|lieferdatum)\s*:\s*(.+)$/im,
	deliveryAddress: /^\s*(delivery\s*address|address|lieferadresse|adresse)\s*:\s*(.+)$/im
};

function matchField(body: string, pattern: RegExp): string | null {
	const match = body.match(pattern);
	const value = match?.[match.length - 1]?.trim();
	return value ? value : null;
}

function parseQuantity(raw: string | null): number | null {
	if (!raw) return null;
	const match = raw.match(/-?\d+/);
	return match ? Number(match[0]) : null;
}

function parseDate(raw: string | null): string | null {
	if (!raw) return null;

	const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	const german = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
	const [year, month, day] = iso
		? [iso[1], iso[2], iso[3]]
		: german
			? [german[3], german[2].padStart(2, '0'), german[1].padStart(2, '0')]
			: [];
	if (!year) return null;

	const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
	const isRealDate = !Number.isNaN(date.getTime()) && date.getUTCDate() === Number(day);
	return isRealDate ? `${year}-${month}-${day}` : null;
}

/**
 * Simulated AI extraction: reads labelled lines ("Quantity: 20") from the email body.
 * A production system would call a document-intelligence model here instead.
 */
export function extractOrderData(email: IncomingEmail): ExtractionResult {
	const raw = Object.fromEntries(
		Object.entries(FIELD_PATTERNS).map(([field, pattern]) => [
			field,
			matchField(email.body, pattern)
		])
	) as Record<keyof OrderData, string | null>;

	if (Object.values(raw).every((value) => value === null)) {
		return { ok: false, reason: 'No order fields could be read from the email.' };
	}

	return {
		ok: true,
		data: {
			customerName: raw.customerName,
			articleNumber: raw.articleNumber?.toUpperCase() ?? null,
			quantity: parseQuantity(raw.quantity),
			deliveryDate: parseDate(raw.deliveryDate),
			deliveryAddress: raw.deliveryAddress
		}
	};
}
