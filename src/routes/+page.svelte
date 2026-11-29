<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { REVIEW_REASON_SHORT, STATUS_LABEL } from '#lib/status.ts';
	import type { OrderStatus } from '#lib/types/order.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let creating = $state(false);
	let resetting = $state(false);
	const samplesComplete = $derived(data.samplesRemaining === 0);

	const timeFormat = new Intl.DateTimeFormat('en-GB', {
		timeZone: 'Europe/Berlin',
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

	function formatTime(iso: string): string {
		return timeFormat.format(new Date(iso));
	}

	function formatRate(rate: number | null): string {
		return rate === null ? '—' : `${Math.round(rate * 100)}%`;
	}

	function statusClass(status: OrderStatus): string {
		return `status status-${status.replaceAll('_', '-')}`;
	}
</script>

<svelte:head>
	<title>Orders</title>
</svelte:head>

<div class="page">
	<section class="kpis" aria-label="Key figures">
		<article>
			<p>Orders today</p>
			<strong>{data.ordersToday}</strong>
		</article>
		<article>
			<p>Needs review</p>
			<strong>{data.needsReview}</strong>
		</article>
		<article>
			<p>Error rate</p>
			<strong>{formatRate(data.errorRate)}</strong>
			<span>Needs review / all orders</span>
		</article>
	</section>

	<section class="panel">
		<header>
			<div>
				<h1>Orders</h1>
				<p>
					{data.orders.length}
					{data.orders.length === 1 ? 'order' : 'orders'}
				</p>
			</div>
			{#if samplesComplete}
				<form
					method="POST"
					action="?/reset"
					use:enhance={({ cancel }) => {
						if (!confirm('Delete all sample orders and start again?')) {
							cancel();
							return;
						}
						resetting = true;
						return async ({ update }) => {
							await update();
							resetting = false;
						};
					}}
				>
					<button class="reset" type="submit" disabled={resetting}>
						{resetting ? 'Resetting…' : 'Reset samples'}
					</button>
				</form>
			{:else}
				<form
					method="POST"
					action="?/create"
					use:enhance={() => {
						creating = true;
						return async ({ update }) => {
							await update();
							creating = false;
						};
					}}
				>
					<button type="submit" disabled={creating}>
						{creating ? 'Creating…' : 'New mock order'}
					</button>
				</form>
			{/if}
		</header>

		{#if form?.message}
			<p class="error" role="alert">{form.message}</p>
		{/if}

		{#if data.orders.length === 0}
			<div class="empty">
				<p>No orders yet.</p>
				<p>Create a mock order to run a sample email through the intake.</p>
			</div>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Received</th>
							<th scope="col">From</th>
							<th scope="col">Subject</th>
							<th scope="col">Customer</th>
							<th scope="col">Article</th>
							<th scope="col">Qty</th>
							<th scope="col">Status</th>
							<th scope="col"><span class="sr">Open</span></th>
						</tr>
					</thead>
					<tbody>
						{#each data.orders as order (order.id)}
							<tr>
								<td class="time">{formatTime(order.receivedAt)}</td>
								<td>{order.from}</td>
								<td class="subject" title={order.subject}>{order.subject}</td>
								<td>{order.customerName ?? '—'}</td>
								<td class="article">{order.articleNumber ?? '—'}</td>
								<td class="qty">{order.quantity ?? '—'}</td>
								<td>
									<span class={statusClass(order.status)}>{STATUS_LABEL[order.status]}</span>
									{#if order.reviewReason}
										<small class="reason">{REVIEW_REASON_SHORT[order.reviewReason]}</small>
									{/if}
								</td>
								<td><a href={resolve('/orders/[id]', { id: order.id })}>View</a></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

<style>
	.page {
		width: min(1120px, calc(100% - 2rem));
		margin: 0 auto;
		padding: 1.5rem 0 3rem;
	}

	.kpis {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.85rem;
		margin-bottom: 1rem;
	}

	.kpis article {
		padding: 1rem 1.1rem 0.9rem;
		background: white;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
	}

	.kpis p,
	.kpis span {
		margin: 0;
		color: #64748b;
		font-size: 0.78rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.kpis strong {
		display: block;
		margin-top: 0.35rem;
		font-size: 1.85rem;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.03em;
		line-height: 1.1;
	}

	.kpis span {
		display: block;
		margin-top: 0.35rem;
		font-size: 0.75rem;
		font-weight: 500;
		letter-spacing: 0;
		text-transform: none;
	}

	.panel {
		background: white;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
		overflow: hidden;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 1rem 1.1rem;
		border-bottom: 1px solid #eef0f3;
	}

	h1 {
		margin: 0;
		font-size: 1.05rem;
	}

	header p {
		margin: 0.15rem 0 0;
		color: #64748b;
		font-size: 0.85rem;
	}

	button {
		padding: 0.55rem 0.9rem;
		border: 0;
		border-radius: 8px;
		background: #0f766e;
		color: white;
		font: inherit;
		font-size: 0.92rem;
		font-weight: 600;
		cursor: pointer;
	}

	button:hover {
		background: #0d6b64;
	}

	button.reset {
		background: #b91c1c;
	}

	button.reset:hover {
		background: #991b1b;
	}

	button:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.error {
		margin: 0;
		padding: 0.7rem 1.1rem;
		background: #fef2f2;
		color: #b91c1c;
		font-size: 0.9rem;
	}

	.empty {
		padding: 3.5rem 1.5rem;
		text-align: center;
		color: #64748b;
	}

	.empty p {
		margin: 0.2rem 0;
	}

	.empty p:first-child {
		color: #0f172a;
		font-weight: 650;
	}

	.table-wrap {
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.92rem;
	}

	th {
		padding: 0.65rem 0.9rem;
		background: #f8fafc;
		color: #64748b;
		font-size: 0.75rem;
		font-weight: 650;
		letter-spacing: 0.04em;
		text-align: left;
		text-transform: uppercase;
	}

	td {
		padding: 0.75rem 0.9rem;
		border-top: 1px solid #f1f5f9;
		vertical-align: middle;
	}

	tbody tr:hover td {
		background: #f8fafc;
	}

	.time,
	.qty,
	.article {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.subject {
		max-width: 16rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	a {
		color: #0f766e;
		font-weight: 650;
		text-decoration: none;
	}

	a:hover {
		text-decoration: underline;
	}

	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}

	.reason {
		display: block;
		margin-top: 0.3rem;
		color: #64748b;
		font-size: 0.75rem;
	}

	.status {
		display: inline-block;
		padding: 0.18rem 0.5rem;
		border-radius: 999px;
		font-size: 0.78rem;
		font-weight: 650;
		white-space: nowrap;
	}

	.status-new {
		background: #e0f2fe;
		color: #075985;
	}

	.status-needs-review {
		background: #fef3c7;
		color: #92400e;
	}

	.status-transferred {
		background: #d1fae5;
		color: #065f46;
	}

	.status-irrelevant {
		background: #f1f5f9;
		color: #475569;
	}

	.status-duplicate {
		background: #ede9fe;
		color: #5b21b6;
	}

	@media (max-width: 760px) {
		.kpis {
			grid-template-columns: 1fr;
		}

		header {
			align-items: stretch;
			flex-direction: column;
		}
	}
</style>
