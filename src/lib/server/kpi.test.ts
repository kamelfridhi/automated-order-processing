import { describe, expect, test } from 'vitest';
import { summarizeOrders } from './kpi.ts';

const today = '2026-11-27';

describe('order summary', () => {
	test('stays empty when there are no orders', () => {
		expect(summarizeOrders([], today)).toEqual({
			ordersToday: 0,
			needsReview: 0,
			errorRate: null
		});
	});

	test('counts today in the business time zone and the review share', () => {
		const summary = summarizeOrders(
			[
				{ status: 'needs_review', createdAt: '2026-11-27T08:00:00Z' },
				{ status: 'transferred', createdAt: '2026-11-27T12:00:00Z' },
				{ status: 'irrelevant', createdAt: '2026-11-26T22:30:00Z' }
			],
			today
		);

		expect(summary).toEqual({ ordersToday: 2, needsReview: 1, errorRate: 1 / 3 });
	});
});
