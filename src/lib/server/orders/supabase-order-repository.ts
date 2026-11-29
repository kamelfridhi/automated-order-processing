import type { SupabaseClient } from '@supabase/supabase-js';
import type {
	FieldIssue,
	Order,
	OrderData,
	OrderEvent,
	OrderStatus,
	ReviewReason
} from '#lib/types/order.ts';
import { normalizeSubject } from '../pipeline/duplicate-check';
import type {
	DuplicateQuery,
	NewOrder,
	NewOrderEvent,
	OrderChanges,
	OrderRepository
} from './order-repository';

interface OrderRow {
	id: string;
	status: OrderStatus;
	email_from: string;
	email_subject: string;
	email_body: string;
	email_hash: string;
	email_received_at: string;
	customer_name: string | null;
	article_number: string | null;
	quantity: number | null;
	delivery_date: string | null;
	delivery_address: string | null;
	extracted_data: OrderData | null;
	review_reason: ReviewReason | null;
	issues: FieldIssue[];
	extraction_error: boolean | null;
	erp_order_id: string | null;
	erp_attempts: number;
	duplicate_of: string | null;
	created_at: string;
	updated_at: string;
}

function toOrder(row: OrderRow): Order {
	return {
		id: row.id,
		status: row.status,
		email: {
			from: row.email_from,
			subject: row.email_subject,
			body: row.email_body,
			hash: row.email_hash,
			receivedAt: row.email_received_at
		},
		data: {
			customerName: row.customer_name,
			articleNumber: row.article_number,
			quantity: row.quantity,
			deliveryDate: row.delivery_date,
			deliveryAddress: row.delivery_address
		},
		extractedData: row.extracted_data,
		reviewReason: row.review_reason,
		issues: row.issues,
		extractionError: row.extraction_error,
		erpOrderId: row.erp_order_id,
		erpAttempts: row.erp_attempts,
		duplicateOf: row.duplicate_of,
		createdAt: row.created_at,
		updatedAt: row.updated_at
	};
}

interface EventRow {
	id: string;
	order_id: string;
	event_type: string;
	from_status: OrderStatus | null;
	to_status: OrderStatus | null;
	details: Record<string, unknown>;
	actor: string;
	created_at: string;
}

function toEvent(row: EventRow): OrderEvent {
	return {
		id: row.id,
		orderId: row.order_id,
		eventType: row.event_type,
		fromStatus: row.from_status,
		toStatus: row.to_status,
		details: row.details,
		actor: row.actor,
		createdAt: row.created_at
	};
}

function toRowChanges(changes: OrderChanges): Partial<OrderRow> {
	const row: Partial<OrderRow> = {};

	if (changes.status !== undefined) row.status = changes.status;
	if (changes.data !== undefined) {
		row.customer_name = changes.data.customerName;
		row.article_number = changes.data.articleNumber;
		row.quantity = changes.data.quantity;
		row.delivery_date = changes.data.deliveryDate;
		row.delivery_address = changes.data.deliveryAddress;
	}
	if (changes.extractedData !== undefined) row.extracted_data = changes.extractedData;
	if (changes.reviewReason !== undefined) row.review_reason = changes.reviewReason;
	if (changes.issues !== undefined) row.issues = changes.issues;
	if (changes.extractionError !== undefined) row.extraction_error = changes.extractionError;
	if (changes.erpOrderId !== undefined) row.erp_order_id = changes.erpOrderId;
	if (changes.erpAttempts !== undefined) row.erp_attempts = changes.erpAttempts;
	if (changes.duplicateOf !== undefined) row.duplicate_of = changes.duplicateOf;

	return row;
}

export class SupabaseOrderRepository implements OrderRepository {
	constructor(private readonly client: SupabaseClient) {}

	async get(id: string): Promise<Order | null> {
		const { data, error } = await this.client
			.from('orders')
			.select()
			.eq('id', id)
			.maybeSingle<OrderRow>();

		if (error) throw new Error(`Could not load order ${id}: ${error.message}`);
		return data ? toOrder(data) : null;
	}

	async clear(): Promise<void> {
		const { error: unlinkError } = await this.client
			.from('orders')
			.update({ duplicate_of: null })
			.not('id', 'is', null);

		if (unlinkError) throw new Error(`Could not clear duplicate links: ${unlinkError.message}`);

		const { error } = await this.client.from('orders').delete().not('id', 'is', null);
		if (error) throw new Error(`Could not delete orders: ${error.message}`);
	}

	async listEvents(orderId: string): Promise<OrderEvent[]> {
		const { data, error } = await this.client
			.from('order_events')
			.select()
			.eq('order_id', orderId)
			.order('created_at', { ascending: true })
			.returns<EventRow[]>();

		if (error) throw new Error(`Could not load events for order ${orderId}: ${error.message}`);
		return data.map(toEvent);
	}

	async list(): Promise<Order[]> {
		const { data, error } = await this.client
			.from('orders')
			.select()
			.order('created_at', { ascending: false })
			.returns<OrderRow[]>();

		if (error) throw new Error(`Could not load orders: ${error.message}`);
		return data.map(toOrder);
	}

	async create(order: NewOrder): Promise<Order> {
		const { data, error } = await this.client
			.from('orders')
			.insert({
				email_from: order.from,
				email_subject: order.subject,
				email_body: order.body,
				email_hash: order.hash,
				email_received_at: order.receivedAt
			})
			.select()
			.single<OrderRow>();

		if (error) throw new Error(`Could not create order: ${error.message}`);
		return toOrder(data);
	}

	async update(id: string, changes: OrderChanges): Promise<Order> {
		const { data, error } = await this.client
			.from('orders')
			.update(toRowChanges(changes))
			.eq('id', id)
			.select()
			.single<OrderRow>();

		if (error) throw new Error(`Could not update order ${id}: ${error.message}`);
		return toOrder(data);
	}

	async addEvent(event: NewOrderEvent): Promise<void> {
		const { error } = await this.client.from('order_events').insert({
			order_id: event.orderId,
			event_type: event.eventType,
			from_status: event.fromStatus,
			to_status: event.toStatus,
			details: event.details ?? {},
			actor: event.actor ?? 'system'
		});

		if (error)
			throw new Error(`Could not record event for order ${event.orderId}: ${error.message}`);
	}

	async findOriginal(query: DuplicateQuery): Promise<Order | null> {
		const { data, error } = await this.client
			.from('orders')
			.select()
			.eq('email_from', query.from)
			.eq('email_hash', query.hash)
			.neq('id', query.excludeId)
			.not('status', 'in', '(duplicate,irrelevant)')
			.order('created_at', { ascending: true })
			.returns<OrderRow[]>();

		if (error) throw new Error(`Could not check for duplicates: ${error.message}`);

		const match = data.find(
			(row) => normalizeSubject(row.email_subject) === query.normalizedSubject
		);
		return match ? toOrder(match) : null;
	}
}
