import { expect, test } from 'vitest';
import { fieldChanges, fieldTone } from './field-state.ts';

test('marks a filled required field as valid', () => {
	expect(fieldTone('customerName', 'Müller Bau GmbH', [])).toBe('valid');
});

test('marks a missing or rejected required field as invalid', () => {
	expect(fieldTone('quantity', '', [])).toBe('invalid');
	expect(
		fieldTone('articleNumber', '12345', [
			{ field: 'articleNumber', message: 'Article number format is invalid (e.g. AB-1234).' }
		])
	).toBe('invalid');
});

test('lists only the fields that changed', () => {
	expect(
		fieldChanges(
			{
				customerName: 'Becker Handel KG',
				articleNumber: 'BH-3307',
				quantity: null,
				deliveryDate: '2026-12-10',
				deliveryAddress: 'Marktplatz 3'
			},
			{
				customerName: 'Becker Handel KG',
				articleNumber: 'BH-3307',
				quantity: 8,
				deliveryDate: '2026-12-10',
				deliveryAddress: 'Marktplatz 3'
			}
		)
	).toEqual([{ field: 'quantity', from: null, to: 8 }]);
});
