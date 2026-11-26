import type { OrderData } from '#lib/types/order.ts';

export type ErpResponse =
	{ accepted: true; erpOrderId: string } | { accepted: false; message: string };

export class ErpUnavailableError extends Error {}

export interface ErpClient {
	submitOrder(orderId: string, data: OrderData): Promise<ErpResponse>;
}

export type SubmissionResult =
	| { outcome: 'accepted'; erpOrderId: string; attempts: number }
	| { outcome: 'rejected'; message: string; attempts: number }
	| { outcome: 'unavailable'; message: string; attempts: number };

export const MAX_ERP_ATTEMPTS = 3;

/** Retries only technical failures; a business rejection is final. */
export async function submitWithRetry(
	erp: ErpClient,
	orderId: string,
	data: OrderData,
	{ maxAttempts = MAX_ERP_ATTEMPTS, retryDelayMs = 500 } = {}
): Promise<SubmissionResult> {
	let lastError = '';

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			const response = await erp.submitOrder(orderId, data);
			return response.accepted
				? { outcome: 'accepted', erpOrderId: response.erpOrderId, attempts: attempt }
				: { outcome: 'rejected', message: response.message, attempts: attempt };
		} catch (error) {
			if (!(error instanceof ErpUnavailableError)) throw error;
			lastError = error.message;
			if (attempt < maxAttempts && retryDelayMs > 0) {
				await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
			}
		}
	}

	return { outcome: 'unavailable', message: lastError, attempts: maxAttempts };
}

/**
 * Simulated ERP. Article prefixes trigger the exception paths:
 * `DIS-` is rejected as discontinued, `TMO-` times out on the first attempt of each order.
 */
export class MockErpClient implements ErpClient {
	private attemptsByOrder = new Map<string, number>();
	private sequence = 1000;

	submitOrder(orderId: string, data: OrderData): Promise<ErpResponse> {
		const attempt = (this.attemptsByOrder.get(orderId) ?? 0) + 1;
		this.attemptsByOrder.set(orderId, attempt);

		if (data.articleNumber?.startsWith('TMO-') && attempt === 1) {
			return Promise.reject(new ErpUnavailableError('ERP did not respond (timeout).'));
		}
		if (data.articleNumber?.startsWith('DIS-')) {
			return Promise.resolve({
				accepted: false,
				message: `Article ${data.articleNumber} is discontinued.`
			});
		}

		this.sequence += 1;
		return Promise.resolve({ accepted: true, erpOrderId: `ERP-${this.sequence}` });
	}
}
