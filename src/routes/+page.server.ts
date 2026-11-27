import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { Order } from '#lib/types/order.ts';
import { SupabaseOrderRepository } from '#lib/server/orders/supabase-order-repository.ts';
import { MockErpClient } from '#lib/server/pipeline/erp-client.ts';
import { processIncomingEmail } from '#lib/server/pipeline/process-email.ts';
import { summarizeOrders } from '#lib/server/kpi.ts';
import { todayInBusinessTimeZone } from '#lib/server/date.ts';
import { supabaseAdmin } from '#lib/server/supabase-admin.ts';
import { buildSampleEmail, randomSampleEmail } from '#lib/server/simulation/sample-emails.ts';

function toRow(order: Order) {
	return {
		id: order.id,
		receivedAt: order.createdAt,
		from: order.email.from,
		subject: order.email.subject,
		customerName: order.data.customerName,
		articleNumber: order.data.articleNumber,
		quantity: order.data.quantity,
		status: order.status
	};
}

export const load: PageServerLoad = async ({ locals }) => {
	const orders = await new SupabaseOrderRepository(locals.supabase).list();
	const summary = summarizeOrders(orders, todayInBusinessTimeZone());

	return {
		orders: orders.map(toRow),
		ordersToday: summary.ordersToday,
		needsReview: summary.needsReview,
		errorRate: summary.errorRate
	};
};

export const actions: Actions = {
	create: async () => {
		try {
			const today = todayInBusinessTimeZone();
			await processIncomingEmail(buildSampleEmail(randomSampleEmail(), today), {
				repository: new SupabaseOrderRepository(supabaseAdmin),
				erp: new MockErpClient(),
				today: () => today
			});
		} catch (cause) {
			console.error('Could not create a mock order:', cause);
			return fail(500, { message: 'The mock order could not be created.' });
		}
	}
};
