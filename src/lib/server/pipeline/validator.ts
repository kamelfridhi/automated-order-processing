import type { FieldIssue, OrderData, OrderField } from '#lib/types/order.ts';

export const REQUIRED_FIELDS: OrderField[] = [
	'customerName',
	'articleNumber',
	'quantity',
	'deliveryDate',
	'deliveryAddress'
];

export const MAX_QUANTITY = 10_000;
const ARTICLE_NUMBER_FORMAT = /^[A-Z]{2,4}-\d{3,6}$/;

export function validateOrder(data: OrderData, today: string): FieldIssue[] {
	const issues: FieldIssue[] = [];

	for (const field of REQUIRED_FIELDS) {
		if (data[field] === null || data[field] === '') {
			issues.push({ field, message: 'Required field is missing.' });
		}
	}

	if (data.articleNumber && !ARTICLE_NUMBER_FORMAT.test(data.articleNumber)) {
		issues.push({
			field: 'articleNumber',
			message: 'Article number format is invalid (e.g. AB-1234).'
		});
	}

	if (data.quantity !== null) {
		if (!Number.isInteger(data.quantity) || data.quantity <= 0) {
			issues.push({ field: 'quantity', message: 'Quantity must be a positive whole number.' });
		} else if (data.quantity > MAX_QUANTITY) {
			issues.push({
				field: 'quantity',
				message: `Quantity exceeds the maximum of ${MAX_QUANTITY}.`
			});
		}
	}

	if (data.deliveryDate && data.deliveryDate < today) {
		issues.push({ field: 'deliveryDate', message: 'Delivery date is in the past.' });
	}

	return issues;
}
