import type {
	FieldIssue,
	Order,
	OrderData,
	OrderEvent,
	OrderStatus,
	ReviewReason
} from '#lib/types/order.ts';

export interface NewOrder {
	from: string;
	subject: string;
	body: string;
	hash: string;
	receivedAt: string;
}

export interface OrderChanges {
	status?: OrderStatus;
	data?: OrderData;
	extractedData?: OrderData | null;
	reviewReason?: ReviewReason | null;
	issues?: FieldIssue[];
	extractionError?: boolean | null;
	erpOrderId?: string | null;
	erpAttempts?: number;
	duplicateOf?: string | null;
}

export interface NewOrderEvent {
	orderId: string;
	eventType: string;
	fromStatus: OrderStatus | null;
	toStatus: OrderStatus | null;
	details?: Record<string, unknown>;
	actor?: string;
}

export interface DuplicateQuery {
	from: string;
	hash: string;
	normalizedSubject: string;
	excludeId: string;
}

export interface OrderRepository {
	create(order: NewOrder): Promise<Order>;
	update(id: string, changes: OrderChanges): Promise<Order>;
	addEvent(event: NewOrderEvent): Promise<void>;
	findOriginal(query: DuplicateQuery): Promise<Order | null>;
	list(): Promise<Order[]>;
	get(id: string): Promise<Order | null>;
	listEvents(orderId: string): Promise<OrderEvent[]>;
	clear(): Promise<void>;
}
