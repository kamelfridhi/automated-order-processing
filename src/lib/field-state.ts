import type { FieldIssue, OrderData, OrderField } from '#lib/types/order.ts';

export const REQUIRED_FIELDS: OrderField[] = [
	'customerName',
	'articleNumber',
	'quantity',
	'deliveryDate',
	'deliveryAddress'
];

export type FieldTone = 'valid' | 'invalid' | 'optional';

export function fieldTone(field: OrderField, value: string, issues: FieldIssue[]): FieldTone {
	if (!REQUIRED_FIELDS.includes(field)) return 'optional';
	if (value.trim() === '' || issues.some((issue) => issue.field === field)) return 'invalid';
	return 'valid';
}

export function messagesFor(field: OrderField, issues: FieldIssue[]): string[] {
	return issues.filter((issue) => issue.field === field).map((issue) => issue.message);
}

export interface FieldChange {
	field: OrderField;
	from: OrderData[OrderField];
	to: OrderData[OrderField];
}

export function fieldChanges(before: OrderData, after: OrderData): FieldChange[] {
	return REQUIRED_FIELDS.filter((field) => before[field] !== after[field]).map((field) => ({
		field,
		from: before[field],
		to: after[field]
	}));
}
