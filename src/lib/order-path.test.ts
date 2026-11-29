import { expect, test } from 'vitest';
import { orderPath, type PathEvent, type PathStep } from './order-path.ts';

function text(steps: PathStep[]): string[] {
	return steps.map((step) =>
		step.kind === 'decision' ? `${step.label} ${step.answer}` : step.label
	);
}

function events(...types: string[]): PathEvent[] {
	return types.map((eventType) => ({ eventType }));
}

test('stops at New when the email has only been received', () => {
	expect(text(orderPath(events('received')))).toEqual(['Email received', 'Set status: New']);
});

test('shows the irrelevant path', () => {
	expect(text(orderPath(events('received', 'classified_irrelevant')))).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? No',
		'Mark as irrelevant',
		'Save'
	]);
});

test('shows the duplicate path', () => {
	expect(text(orderPath(events('received', 'duplicate_detected')))).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? Yes',
		'Duplicate? Yes',
		'Mark as duplicate',
		'Save'
	]);
});

test('shows a valid order accepted by the ERP', () => {
	expect(text(orderPath(events('received', 'erp_accepted')))).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? Yes',
		'Duplicate? No',
		'Extract order data',
		'Extracted? Yes',
		'Order validation',
		'Complete and valid? Yes',
		'ERP order submission',
		'Accepted by the ERP? Yes',
		'Set status: Transferred',
		'Save'
	]);
});

test('stops in manual review when extraction fails', () => {
	expect(text(orderPath(events('received', 'extraction_failed')))).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? Yes',
		'Duplicate? No',
		'Extract order data',
		'Extracted? No',
		'Set status: Needs review',
		'Manual review'
	]);
});

test('stops in manual review when validation fails', () => {
	expect(text(orderPath(events('received', 'validation_failed')))).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? Yes',
		'Duplicate? No',
		'Extract order data',
		'Extracted? Yes',
		'Order validation',
		'Complete and valid? No',
		'Set status: Needs review',
		'Manual review'
	]);
});

test('returns an ERP rejection to manual review', () => {
	expect(text(orderPath(events('received', 'erp_rejected'))).at(-3)).toBe(
		'Accepted by the ERP? No'
	);
	expect(text(orderPath(events('received', 'erp_unavailable'))).slice(-2)).toEqual([
		'Set status: Needs review',
		'Manual review'
	]);
});

test('continues through a correction and a second ERP result', () => {
	const steps = orderPath([
		{ eventType: 'received' },
		{ eventType: 'extraction_failed' },
		{ eventType: 'order_corrected', details: { extractionError: true } },
		{ eventType: 'erp_rejected' },
		{ eventType: 'order_corrected', details: { extractionError: false } },
		{ eventType: 'erp_accepted' }
	]);

	expect(text(steps)).toEqual([
		'Email received',
		'Set status: New',
		'Classify email',
		'Order-related? Yes',
		'Duplicate? No',
		'Extract order data',
		'Extracted? No',
		'Set status: Needs review',
		'Manual review',
		'Review and correct order data',
		'Extraction error? Yes',
		'Record extraction error',
		'ERP order submission',
		'Accepted by the ERP? No',
		'Set status: Needs review',
		'Manual review',
		'Review and correct order data',
		'Extraction error? No',
		'ERP order submission',
		'Accepted by the ERP? Yes',
		'Set status: Transferred',
		'Save'
	]);
});
