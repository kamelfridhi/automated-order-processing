import type { IncomingEmail, Order, OrderData, OrderStatus } from '#lib/types/order.ts';
import type { OrderChanges, OrderRepository } from '../orders/order-repository';
import { isOrderRelated } from './classifier';
import { hashBody, normalizeSender, normalizeSubject } from './duplicate-check';
import { submitWithRetry, type ErpClient } from './erp-client';
import { extractOrderData } from './extractor';
import { validateOrder } from './validator';

export interface PipelineDependencies {
	repository: OrderRepository;
	erp: ErpClient;
	today: () => string;
	erpRetryDelayMs?: number;
}

async function changeStatus(
	order: Order,
	status: OrderStatus,
	changes: OrderChanges,
	eventType: string,
	details: Record<string, unknown>,
	{ repository }: PipelineDependencies,
	actor = 'system'
): Promise<Order> {
	const updated = await repository.update(order.id, { ...changes, status });
	await repository.addEvent({
		orderId: order.id,
		eventType,
		fromStatus: order.status,
		toStatus: status,
		details,
		actor
	});
	return updated;
}

export async function submitToErp(
	order: Order,
	data: OrderData,
	deps: PipelineDependencies,
	actor = 'system'
): Promise<Order> {
	const result = await submitWithRetry(deps.erp, order.id, data, {
		retryDelayMs: deps.erpRetryDelayMs
	});
	const erpAttempts = order.erpAttempts + result.attempts;

	switch (result.outcome) {
		case 'accepted':
			return changeStatus(
				order,
				'transferred',
				{ data, erpOrderId: result.erpOrderId, erpAttempts, reviewReason: null, issues: [] },
				'erp_accepted',
				{ erpOrderId: result.erpOrderId, attempts: result.attempts },
				deps,
				actor
			);
		case 'rejected':
			return changeStatus(
				order,
				'needs_review',
				{
					data,
					erpAttempts,
					reviewReason: 'erp_rejected',
					issues: [{ field: null, message: result.message }]
				},
				'erp_rejected',
				{ message: result.message, attempts: result.attempts },
				deps,
				actor
			);
		case 'unavailable':
			return changeStatus(
				order,
				'needs_review',
				{
					data,
					erpAttempts,
					reviewReason: 'erp_unavailable',
					issues: [{ field: null, message: `ERP unavailable after ${result.attempts} attempts.` }]
				},
				'erp_unavailable',
				{ message: result.message, attempts: result.attempts },
				deps,
				actor
			);
	}
}

export async function processIncomingEmail(
	email: IncomingEmail,
	deps: PipelineDependencies
): Promise<Order> {
	const { repository } = deps;

	const order = await repository.create({
		from: normalizeSender(email.from),
		subject: email.subject.trim(),
		body: email.body,
		hash: hashBody(email.body),
		receivedAt: email.receivedAt ?? new Date().toISOString()
	});
	await repository.addEvent({
		orderId: order.id,
		eventType: 'received',
		fromStatus: null,
		toStatus: 'new'
	});

	if (!isOrderRelated(email)) {
		return changeStatus(order, 'irrelevant', {}, 'classified_irrelevant', {}, deps);
	}

	const original = await repository.findOriginal({
		from: order.email.from,
		hash: order.email.hash,
		normalizedSubject: normalizeSubject(order.email.subject),
		excludeId: order.id
	});
	if (original) {
		return changeStatus(
			order,
			'duplicate',
			{ duplicateOf: original.id },
			'duplicate_detected',
			{ duplicateOf: original.id },
			deps
		);
	}

	const extraction = extractOrderData(email);
	if (!extraction.ok) {
		return changeStatus(
			order,
			'needs_review',
			{ reviewReason: 'extraction_failed', issues: [{ field: null, message: extraction.reason }] },
			'extraction_failed',
			{ reason: extraction.reason },
			deps
		);
	}

	const data = extraction.data;
	const issues = validateOrder(data, deps.today());
	if (issues.length > 0) {
		return changeStatus(
			order,
			'needs_review',
			{ data, extractedData: data, reviewReason: 'validation_failed', issues },
			'validation_failed',
			{ issues },
			deps
		);
	}

	const validOrder = await repository.update(order.id, { data, extractedData: data });
	return submitToErp(validOrder, data, deps);
}
