import type { OrderStatus } from '#lib/types/order.ts';

export const REVIEW_REASON_SHORT = {
	extraction_failed: 'Extraction failed',
	validation_failed: 'Validation failed',
	erp_rejected: 'ERP rejected',
	erp_unavailable: 'ERP unavailable'
} as const;

export const FIELD_LABEL = {
	customerName: 'Customer',
	articleNumber: 'Article number',
	quantity: 'Quantity',
	deliveryDate: 'Delivery date',
	deliveryAddress: 'Delivery address'
} as const;

export const REVIEW_REASON_LABEL = {
	extraction_failed: 'The order fields could not be read from the email.',
	validation_failed: 'A required field is missing or a value is invalid.',
	erp_rejected: 'The ERP rejected the order.',
	erp_unavailable: 'The ERP could not be reached.'
} as const;

export const EVENT_LABEL: Record<string, string> = {
	received: 'Email received',
	classified_irrelevant: 'Marked as irrelevant',
	duplicate_detected: 'Marked as duplicate',
	extraction_failed: 'Extraction failed',
	validation_failed: 'Validation failed',
	erp_accepted: 'Accepted by the ERP',
	erp_rejected: 'Rejected by the ERP',
	erp_unavailable: 'ERP unavailable',
	extraction_error_recorded: 'Recorded as an extraction error',
	reviewed_without_extraction_error: 'Reviewed, not an extraction error',
	order_corrected: 'Corrected the order and sent it to the ERP'
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
	new: 'New',
	needs_review: 'Needs review',
	transferred: 'Transferred',
	irrelevant: 'Irrelevant',
	duplicate: 'Duplicate'
};
