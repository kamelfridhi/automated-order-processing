import type { IncomingEmail } from '#lib/types/order.ts';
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

export function randomSampleEmail(): SampleEmail {
	return SAMPLE_EMAILS[Math.floor(Math.random() * SAMPLE_EMAILS.length)];
}
