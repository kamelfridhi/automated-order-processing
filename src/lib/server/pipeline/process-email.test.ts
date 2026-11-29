import { describe, expect, test } from 'vitest';
import { EMPTY_ORDER_DATA, type Order, type OrderEvent } from '#lib/types/order.ts';
import type {
	DuplicateQuery,
	NewOrder,
	NewOrderEvent,
	OrderChanges,
	OrderRepository
} from '../orders/order-repository';
import { normalizeSubject } from './duplicate-check';
import { ErpUnavailableError, MockErpClient, type ErpClient } from './erp-client';
import { processIncomingEmail, submitToErp, type PipelineDependencies } from './process-email';
import { validateOrder } from './validator';
import { buildSampleEmail, findSampleEmail, type SampleEmail } from '../simulation/sample-emails';

const TODAY = '2026-11-26';

class MemoryOrderRepository implements OrderRepository {
	readonly orders: Order[] = [];
	readonly events: NewOrderEvent[] = [];

	create(input: NewOrder): Promise<Order> {
		const order: Order = {
			id: crypto.randomUUID(),
			status: 'new',
			email: { ...input },
			data: { ...EMPTY_ORDER_DATA },
			extractedData: null,
			reviewReason: null,
			issues: [],
			extractionError: null,
			erpOrderId: null,
			erpAttempts: 0,
			duplicateOf: null,
			createdAt: input.receivedAt,
			updatedAt: input.receivedAt
		};
		this.orders.push(order);
		return Promise.resolve(structuredClone(order));
	}

	update(id: string, changes: OrderChanges): Promise<Order> {
		const order = this.orders.find((candidate) => candidate.id === id);
		if (!order) return Promise.reject(new Error(`Unknown order ${id}`));
		Object.assign(order, changes);
		return Promise.resolve(structuredClone(order));
	}

	addEvent(event: NewOrderEvent): Promise<void> {
		this.events.push(event);
		return Promise.resolve();
	}

	list(): Promise<Order[]> {
		const newestFirst = [...this.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		return Promise.resolve(newestFirst.map((order) => structuredClone(order)));
	}

	get(id: string): Promise<Order | null> {
		const order = this.orders.find((candidate) => candidate.id === id);
		return Promise.resolve(order ? structuredClone(order) : null);
	}

	clear(): Promise<void> {
		this.orders.length = 0;
		this.events.length = 0;
		return Promise.resolve();
	}

	listEvents(orderId: string): Promise<OrderEvent[]> {
		return Promise.resolve(
			this.events
				.filter((event) => event.orderId === orderId)
				.map((event, index) => ({
					id: String(index),
					orderId: event.orderId,
					eventType: event.eventType,
					fromStatus: event.fromStatus,
					toStatus: event.toStatus,
					details: event.details ?? {},
					actor: event.actor ?? 'system',
					createdAt: ''
				}))
		);
	}

	findOriginal(query: DuplicateQuery): Promise<Order | null> {
		const match = this.orders.find(
			(order) =>
				order.id !== query.excludeId &&
				order.email.from === query.from &&
				order.email.hash === query.hash &&
				normalizeSubject(order.email.subject) === query.normalizedSubject &&
				order.status !== 'duplicate' &&
				order.status !== 'irrelevant'
		);
		return Promise.resolve(match ? structuredClone(match) : null);
	}
}

function setup() {
	const repository = new MemoryOrderRepository();
	const deps: PipelineDependencies = {
		repository,
		erp: new MockErpClient(),
		today: () => TODAY,
		erpRetryDelayMs: 0
	};
	return { repository, deps };
}

function emailOf(id: string): SampleEmail {
	const sample = findSampleEmail(id);
	if (!sample) throw new Error(`Missing sample ${id}`);
	return sample;
}

describe('order intake', () => {
	test('transfers a complete order and keeps the extracted data', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(buildSampleEmail(emailOf('valid-order'), TODAY), deps);

		expect(order.status).toBe('transferred');
		expect(order.data).toEqual({
			customerName: 'Müller Bau GmbH',
			articleNumber: 'MB-1001',
			quantity: 20,
			deliveryDate: '2026-12-10',
			deliveryAddress: 'Hauptstraße 12, 80331 München'
		});
		expect(order.extractedData).toEqual(order.data);
		expect(order.erpOrderId).toBe('ERP-1001');
		expect(order.erpAttempts).toBe(1);
	});

	test('reads a German order with a German date', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(
			buildSampleEmail(emailOf('valid-order-german'), TODAY),
			deps
		);

		expect(order.status).toBe('transferred');
		expect(order.data.customerName).toBe('Schmidt Technik AG');
		expect(order.data.quantity).toBe(150);
		expect(order.data.deliveryDate).toBe('2026-12-10');
	});

	test('marks a newsletter as irrelevant and skips extraction', async () => {
		const { repository, deps } = setup();
		const order = await processIncomingEmail(buildSampleEmail(emailOf('newsletter'), TODAY), deps);

		expect(order.status).toBe('irrelevant');
		expect(order.data).toEqual(EMPTY_ORDER_DATA);
		expect(repository.events.map((event) => event.eventType)).toEqual([
			'received',
			'classified_irrelevant'
		]);
	});

	test('marks a resent email as a duplicate of the original order', async () => {
		const { deps } = setup();
		const original = await processIncomingEmail(
			buildSampleEmail(emailOf('valid-order'), TODAY),
			deps
		);
		const resent = await processIncomingEmail(
			buildSampleEmail(emailOf('duplicate-resend'), TODAY),
			deps
		);

		expect(resent.status).toBe('duplicate');
		expect(resent.duplicateOf).toBe(original.id);
		expect(resent.erpAttempts).toBe(0);
	});

	test('does not treat the same content with a different subject as a duplicate', async () => {
		const { deps } = setup();
		const first = buildSampleEmail(emailOf('valid-order'), TODAY);
		await processIncomingEmail(first, deps);
		const second = await processIncomingEmail({ ...first, subject: 'Order 4712' }, deps);

		expect(second.status).toBe('transferred');
		expect(second.duplicateOf).toBeNull();
	});

	test('sends an order with a missing quantity to review', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(
			buildSampleEmail(emailOf('missing-quantity'), TODAY),
			deps
		);

		expect(order.status).toBe('needs_review');
		expect(order.reviewReason).toBe('validation_failed');
		expect(order.issues).toEqual([{ field: 'quantity', message: 'Required field is missing.' }]);
		expect(order.erpOrderId).toBeNull();
	});

	test('reports every invalid field', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(
			buildSampleEmail(emailOf('invalid-values'), TODAY),
			deps
		);

		expect(order.status).toBe('needs_review');
		expect(order.issues.map((issue) => issue.field)).toEqual([
			'articleNumber',
			'quantity',
			'deliveryDate'
		]);
	});

	test('sends an unreadable order-related email to review', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(buildSampleEmail(emailOf('unreadable'), TODAY), deps);

		expect(order.status).toBe('needs_review');
		expect(order.reviewReason).toBe('extraction_failed');
		expect(order.extractedData).toBeNull();
	});

	test('sends an order the ERP rejects to review without retrying', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(
			buildSampleEmail(emailOf('erp-rejected'), TODAY),
			deps
		);

		expect(order.status).toBe('needs_review');
		expect(order.reviewReason).toBe('erp_rejected');
		expect(order.issues[0]?.message).toBe('Article DIS-2040 is discontinued.');
		expect(order.erpAttempts).toBe(1);
	});

	test('retries a timeout and transfers the order on the next attempt', async () => {
		const { deps } = setup();
		const order = await processIncomingEmail(buildSampleEmail(emailOf('erp-timeout'), TODAY), deps);

		expect(order.status).toBe('transferred');
		expect(order.erpAttempts).toBe(2);
		expect(order.erpOrderId).toBe('ERP-1001');
	});

	test('sends the order to review when the ERP stays unavailable', async () => {
		const { repository, deps } = setup();
		const erp: ErpClient = {
			submitOrder: () => Promise.reject(new ErpUnavailableError('ERP did not respond.'))
		};
		const order = await processIncomingEmail(buildSampleEmail(emailOf('valid-order'), TODAY), {
			...deps,
			erp
		});

		expect(order.status).toBe('needs_review');
		expect(order.reviewReason).toBe('erp_unavailable');
		expect(order.erpAttempts).toBe(3);
		expect(repository.events.at(-1)?.eventType).toBe('erp_unavailable');
	});

	test('transfers an order after a reviewer corrects it', async () => {
		const { repository, deps } = setup();
		const order = await processIncomingEmail(
			buildSampleEmail(emailOf('missing-quantity'), TODAY),
			deps
		);

		const corrected = await submitToErp(
			order,
			{ ...order.data, quantity: 8 },
			deps,
			'reviewer@example.com'
		);

		expect(corrected.status).toBe('transferred');
		expect(corrected.data.quantity).toBe(8);
		expect(corrected.reviewReason).toBeNull();
		expect(repository.events.at(-1)).toMatchObject({
			eventType: 'erp_accepted',
			fromStatus: 'needs_review',
			toStatus: 'transferred',
			actor: 'reviewer@example.com'
		});
	});
});

describe('order validation', () => {
	const valid = {
		customerName: 'Test GmbH',
		articleNumber: 'AB-1234',
		quantity: 1,
		deliveryDate: '2026-12-01',
		deliveryAddress: 'Testweg 1'
	};

	test('accepts a complete order', () => {
		expect(validateOrder(valid, TODAY)).toEqual([]);
	});

	test('rejects a quantity above the maximum', () => {
		const issues = validateOrder({ ...valid, quantity: 10_001 }, TODAY);
		expect(issues).toEqual([
			{ field: 'quantity', message: 'Quantity exceeds the maximum of 10000.' }
		]);
	});
});

describe('subject normalization', () => {
	test('ignores reply and forward prefixes and letter case', () => {
		expect(normalizeSubject('  AW: Re: Order 4711 ')).toBe('order 4711');
		expect(normalizeSubject('WG: Fwd: Bestellung')).toBe('bestellung');
	});
});
