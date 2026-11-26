import { error, isHttpError, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { IncomingEmail, Order } from '#lib/types/order.ts';
import { SupabaseOrderRepository } from '#lib/server/orders/supabase-order-repository.ts';
import { MockErpClient } from '#lib/server/pipeline/erp-client.ts';
import { processIncomingEmail } from '#lib/server/pipeline/process-email.ts';
import { todayInBusinessTimeZone } from '#lib/server/date.ts';
import { supabaseAdmin } from '#lib/server/supabase-admin.ts';
import { buildSampleEmail, findSampleEmail } from '#lib/server/simulation/sample-emails.ts';

interface IntakeRequest {
	scenario?: unknown;
	from?: unknown;
	subject?: unknown;
	body?: unknown;
}

function asText(value: unknown): string | null {
	return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function readEmail(input: IntakeRequest): IncomingEmail {
	if (input.scenario !== undefined) {
		const scenario = asText(input.scenario);
		const sample = scenario ? findSampleEmail(scenario) : undefined;
		if (!sample) error(400, `Unknown scenario "${scenario ?? ''}".`);
		return buildSampleEmail(sample, todayInBusinessTimeZone());
	}

	const from = asText(input.from);
	const subject = asText(input.subject);
	const body = asText(input.body);
	if (!from || !subject || !body) {
		error(400, 'Provide "scenario", or all of "from", "subject" and "body".');
	}
	return { from, subject, body };
}

function toResult(order: Order) {
	return {
		id: order.id,
		status: order.status,
		customerName: order.data.customerName,
		articleNumber: order.data.articleNumber,
		quantity: order.data.quantity,
		reviewReason: order.reviewReason,
		issues: order.issues,
		erpOrderId: order.erpOrderId,
		erpAttempts: order.erpAttempts,
		duplicateOf: order.duplicateOf
	};
}

export const POST: RequestHandler = async ({ request }) => {
	let input: IntakeRequest;
	try {
		const parsed: unknown = await request.json();
		if (typeof parsed !== 'object' || parsed === null)
			error(400, 'Request body must be a JSON object.');
		input = parsed;
	} catch (cause) {
		if (isHttpError(cause)) throw cause;
		error(400, 'Request body must be JSON.');
	}

	const email = readEmail(input);

	try {
		const order = await processIncomingEmail(email, {
			repository: new SupabaseOrderRepository(supabaseAdmin),
			erp: new MockErpClient(),
			today: todayInBusinessTimeZone
		});
		return json(toResult(order), { status: 201 });
	} catch (cause) {
		console.error('Order intake failed:', cause);
		error(500, 'Order intake failed.');
	}
};
