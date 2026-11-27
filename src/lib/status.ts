import type { OrderStatus } from '#lib/types/order.ts';

export const STATUS_LABEL: Record<OrderStatus, string> = {
	new: 'New',
	needs_review: 'Needs review',
	transferred: 'Transferred',
	irrelevant: 'Irrelevant',
	duplicate: 'Duplicate'
};
