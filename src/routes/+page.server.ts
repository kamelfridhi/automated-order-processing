import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { Order } from '#lib/types/order.ts';
import { SupabaseOrderRepository } from '#lib/server/orders/supabase-order-repository.ts';
import { MockErpClient } from '#lib/server/pipeline/erp-client.ts';
import { processIncomingEmail } from '#lib/server/pipeline/process-email.ts';
import { summarizeOrders } from '#lib/server/kpi.ts';
import { todayInBusinessTimeZone } from '#lib/server/date.ts';
import { supabaseAdmin } from '#lib/server/supabase-admin.ts';
import {
	buildSampleEmail,
	pickNextSample,
	remainingSamples
} from '#lib/server/simulation/sample-emails.ts';

function toRow(order: Order) {
	return {
		id: order.id,
		receivedAt: order.createdAt,
		from: order.email.from,
		subject: order.email.subject,
		customerName: order.data.customerName,
		articleNumber: order.data.articleNumber,
		quantity: order.data.quantity,
		status: order.status,
		reviewReason: order.reviewReason
	};
}

function identities(orders: Order[]) {
	return orders.map((order) => ({
		from: order.email.from,
		subject: order.email.subject,
		status: order.status
	}));
}

export const load: PageServerLoad = async ({ locals }) => {
	const orders = await new SupabaseOrderRepository(locals.supabase).list();
	const summary = summarizeOrders(orders, todayInBusinessTimeZone());

	return {
		orders: orders.map(toRow),
		ordersToday: summary.ordersToday,
		needsReview: summary.needsReview,
		errorRate: summary.errorRate,
		samplesRemaining: remainingSamples(identities(orders)).length
	};
};

export const actions: Actions = {
	create: async () => {
		try {
			const today = todayInBusinessTimeZone();
			const repository = new SupabaseOrderRepository(supabaseAdmin);
			const sample = pickNextSample(identities(await repository.list()));
			if (!sample) {
				return fail(400, { message: 'All sample cases are already in the list.' });
			}
			await processIncomingEmail(buildSampleEmail(sample, today), {
				repository,
				erp: new MockErpClient(),
				today: () => today
			});
		} catch (cause) {
			console.error('Could not create a mock order:', cause);
			return fail(500, { message: 'The mock order could not be created.' });
		}
	},

	reset: async () => {
		try {
			await new SupabaseOrderRepository(supabaseAdmin).clear();
		} catch (cause) {
			console.error('Could not reset the sample orders:', cause);
			return fail(500, { message: 'The sample orders could not be deleted.' });
		}
	}
};
