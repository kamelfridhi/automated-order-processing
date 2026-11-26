export const ORDER_STATUSES = [
	'new',
	'needs_review',
	'transferred',
	'irrelevant',
	'duplicate'
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type ReviewReason =
	'extraction_failed' | 'validation_failed' | 'erp_rejected' | 'erp_unavailable';

export interface IncomingEmail {
	from: string;
	subject: string;
	body: string;
	receivedAt?: string;
}

export interface OrderData {
	customerName: string | null;
	articleNumber: string | null;
	quantity: number | null;
	deliveryDate: string | null;
	deliveryAddress: string | null;
}

export type OrderField = keyof OrderData;

export interface FieldIssue {
	field: OrderField | null;
	message: string;
}

export interface Order {
	id: string;
	status: OrderStatus;
	email: {
		from: string;
		subject: string;
		body: string;
		hash: string;
		receivedAt: string;
	};
	data: OrderData;
	extractedData: OrderData | null;
	reviewReason: ReviewReason | null;
	issues: FieldIssue[];
	extractionError: boolean | null;
	erpOrderId: string | null;
	erpAttempts: number;
	duplicateOf: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface OrderEvent {
	id: string;
	orderId: string;
	eventType: string;
	fromStatus: OrderStatus | null;
	toStatus: OrderStatus | null;
	details: Record<string, unknown>;
	actor: string;
	createdAt: string;
}

export const EMPTY_ORDER_DATA: OrderData = {
	customerName: null,
	articleNumber: null,
	quantity: null,
	deliveryDate: null,
	deliveryAddress: null
};
