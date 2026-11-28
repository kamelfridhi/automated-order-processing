import type { IncomingEmail, OrderStatus } from '#lib/types/order.ts';
import { normalizeSender, normalizeSubject } from '../pipeline/duplicate-check.ts';
import samples from './sample-emails.json';

export interface SampleEmail {
	id: string;
	description: string;
	from: string;
	subject: string;
	body: string;
}

export const SAMPLE_EMAILS: SampleEmail[] = samples;

function addDays(isoDate: string, days: number): string {
	const date = new Date(`${isoDate}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

function toGermanDate(isoDate: string): string {
	const [year, month, day] = isoDate.split('-');
	return `${day}.${month}.${year}`;
}

/** Fills date placeholders relative to `today` so the samples never expire. */
export function buildSampleEmail(sample: SampleEmail, today: string): IncomingEmail {
	const deliveryDate = addDays(today, 14);
	const body = sample.body
		.replaceAll('{{deliveryDate}}', deliveryDate)
		.replaceAll('{{deliveryDateDe}}', toGermanDate(deliveryDate))
		.replaceAll('{{pastDate}}', addDays(today, -10));

	return { from: sample.from, subject: sample.subject, body };
}

export function findSampleEmail(id: string): SampleEmail | undefined {
	return SAMPLE_EMAILS.find((sample) => sample.id === id);
}

export interface StoredEmail {
	from: string;
	subject: string;
	status: OrderStatus;
}

const DUPLICATE_SAMPLE_ID = 'duplicate-resend';
const ORIGINAL_SAMPLE_ID = 'valid-order';

function sameEmail(sample: SampleEmail, order: StoredEmail): boolean {
	return (
		normalizeSender(order.from) === normalizeSender(sample.from) &&
		normalizeSubject(order.subject) === normalizeSubject(sample.subject)
	);
}

function sampleIsUsed(sample: SampleEmail, existing: StoredEmail[]): boolean {
	const matches = existing.filter((order) => sameEmail(sample, order));
	if (sample.id === DUPLICATE_SAMPLE_ID) {
		return matches.some((order) => order.status === 'duplicate');
	}
	return matches.some((order) => order.status !== 'duplicate');
}

/** Samples still missing from the list. The deliberate duplicate waits for its original. */
export function remainingSamples(existing: StoredEmail[]): SampleEmail[] {
	const original = findSampleEmail(ORIGINAL_SAMPLE_ID);
	const originalIsStored = original ? sampleIsUsed(original, existing) : false;

	return SAMPLE_EMAILS.filter((sample) => {
		if (sample.id === DUPLICATE_SAMPLE_ID && !originalIsStored) return false;
		return !sampleIsUsed(sample, existing);
	});
}

export function pickNextSample(existing: StoredEmail[]): SampleEmail | null {
	const remaining = remainingSamples(existing);
	if (remaining.length === 0) return null;
	return remaining[Math.floor(Math.random() * remaining.length)];
}
