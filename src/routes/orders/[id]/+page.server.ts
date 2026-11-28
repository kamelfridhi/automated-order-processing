import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { FieldIssue, OrderData } from '#lib/types/order.ts';
import { SupabaseOrderRepository } from '#lib/server/orders/supabase-order-repository.ts';
import { MockErpClient } from '#lib/server/pipeline/erp-client.ts';
import { submitToErp } from '#lib/server/pipeline/process-email.ts';
import { validateOrder } from '#lib/server/pipeline/validator.ts';
import { todayInBusinessTimeZone } from '#lib/server/date.ts';
import { fieldChanges } from '#lib/field-state.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value.trim() : '';
}

function readOrder(form: FormData): { data: OrderData; quantityText: string } {
	const quantityText = text(form, 'quantity');
	const quantity = /^-?\d+$/.test(quantityText) ? Number(quantityText) : null;

	return {
		quantityText,
		data: {
			customerName: text(form, 'customerName') || null,
			articleNumber: text(form, 'articleNumber').toUpperCase() || null,
			quantity,
			deliveryDate: text(form, 'deliveryDate') || null,
			deliveryAddress: text(form, 'deliveryAddress') || null
		}
	};
}

function withQuantityFormat(issues: FieldIssue[], quantityText: string): FieldIssue[] {
	if (quantityText === '' || /^-?\d+$/.test(quantityText)) return issues;
	return [
		...issues.filter((issue) => issue.field !== 'quantity'),
		{ field: 'quantity', message: 'Quantity must be a positive whole number.' }
	];
}

function formValues(data: OrderData, quantityText: string, extractionError: string) {
	return {
		customerName: data.customerName ?? '',
		articleNumber: data.articleNumber ?? '',
		quantity: quantityText,
		deliveryDate: data.deliveryDate ?? '',
		deliveryAddress: data.deliveryAddress ?? '',
		extractionError
	};
}

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!UUID.test(params.id)) error(404, 'Order not found');

	const repository = new SupabaseOrderRepository(locals.supabase);
	const order = await repository.get(params.id);
	if (!order) error(404, 'Order not found');

	const events = await repository.listEvents(order.id);
	return { order, events };
};

export const actions: Actions = {
	send: async ({ request, params, locals }) => {
		if (!UUID.test(params.id)) error(404, 'Order not found');

		const repository = new SupabaseOrderRepository(locals.supabase);
		const order = await repository.get(params.id);
		if (!order) error(404, 'Order not found');
		if (order.status !== 'needs_review') {
			return fail(400, {
				...formValues(
					order.data,
					order.data.quantity === null ? '' : String(order.data.quantity),
					''
				),
				issues: [] as FieldIssue[],
				message: 'This order is not waiting for review.'
			});
		}

		const form = await request.formData();
		const { data, quantityText } = readOrder(form);
		const extractionAnswer = text(form, 'extractionError');
		const values = formValues(data, quantityText, extractionAnswer);

		if (extractionAnswer !== 'yes' && extractionAnswer !== 'no') {
			return fail(400, {
				...values,
				issues: [] as FieldIssue[],
				message: 'Say whether this was an extraction error.'
			});
		}

		const issues = withQuantityFormat(validateOrder(data, todayInBusinessTimeZone()), quantityText);
		if (issues.length > 0) {
			return fail(400, {
				...values,
				issues,
				message: 'Correct the highlighted fields before sending the order.'
			});
		}

		const actor = locals.user?.email ?? 'reviewer';
		const extractionError = extractionAnswer === 'yes';

		try {
			await repository.update(order.id, { extractionError });
			await repository.addEvent({
				orderId: order.id,
				eventType: 'order_corrected',
				fromStatus: order.status,
				toStatus: order.status,
				details: {
					extractionError,
					changes: fieldChanges(order.data, data)
				},
				actor
			});
			await submitToErp(
				order,
				data,
				{ repository, erp: new MockErpClient(), today: todayInBusinessTimeZone },
				actor
			);
		} catch (cause) {
			console.error('Could not send the corrected order:', cause);
			return fail(500, {
				...values,
				issues: [] as FieldIssue[],
				message: 'The order could not be sent.'
			});
		}

		redirect(303, `/orders/${order.id}`);
	}
};
