import { expect, test } from 'vitest';
import { remainingSamples, type StoredEmail } from './sample-emails.ts';

const original: StoredEmail = {
	from: 'purchasing@mueller-bau.de',
	subject: 'Order 4711',
	status: 'transferred'
};

test('waits with the deliberate duplicate until the original order exists', () => {
	const ids = remainingSamples([]).map((sample) => sample.id);
	expect(ids).not.toContain('duplicate-resend');
	expect(ids).toContain('valid-order');
});

test('offers the deliberate duplicate once, after the original is stored', () => {
	const ids = remainingSamples([original]).map((sample) => sample.id);
	expect(ids).toContain('duplicate-resend');
	expect(ids).not.toContain('valid-order');
});

test('stops when every sample, including the duplicate, is stored', () => {
	const stored: StoredEmail[] = [
		original,
		{ from: 'Purchasing@mueller-bau.de', subject: 'Re: Order 4711', status: 'duplicate' },
		{
			from: 'einkauf@schmidt-technik.de',
			subject: 'Bestellung Nr. 2026-118',
			status: 'transferred'
		},
		{ from: 'news@supplier-portal.com', subject: 'Our November newsletter', status: 'irrelevant' },
		{ from: 'orders@becker-handel.de', subject: 'New order', status: 'needs_review' },
		{ from: 'einkauf@weber-metall.de', subject: 'Order request', status: 'needs_review' },
		{ from: 'info@klein-werkzeuge.de', subject: 'Order', status: 'needs_review' },
		{
			from: 'purchasing@fischer-elektro.de',
			subject: 'Purchase order PO-5521',
			status: 'needs_review'
		},
		{ from: 'orders@hoffmann-logistik.de', subject: 'Order 99812', status: 'transferred' }
	];

	expect(remainingSamples(stored)).toEqual([]);
});
