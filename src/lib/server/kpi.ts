import type { OrderStatus } from '#lib/types/order.ts';
import { dateInBusinessTimeZone } from './date.ts';

export interface OrderSummaryInput {
	status: OrderStatus;
	createdAt: string;
}

export interface OrderSummary {
	ordersToday: number;
	needsReview: number;
	errorRate: number | null;
}

/** Error rate is the share of orders currently waiting for manual review. */
export function summarizeOrders(orders: OrderSummaryInput[], today: string): OrderSummary {
	const needsReview = orders.filter((order) => order.status === 'needs_review').length;

	return {
		ordersToday: orders.filter((order) => dateInBusinessTimeZone(order.createdAt) === today).length,
		needsReview,
		errorRate: orders.length === 0 ? null : needsReview / orders.length
	};
}
