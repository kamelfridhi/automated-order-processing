<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { fieldTone, messagesFor, type FieldChange, type FieldTone } from '#lib/field-state.ts';
	import { orderPath } from '#lib/order-path.ts';
	import { EVENT_LABEL, FIELD_LABEL, REVIEW_REASON_LABEL, STATUS_LABEL } from '#lib/status.ts';
	import type { FieldIssue, OrderField, OrderStatus } from '#lib/types/order.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let sending = $state(false);

	const fields = [
		{ key: 'customerName', label: 'Customer', type: 'text' },
		{ key: 'articleNumber', label: 'Article number', type: 'text' },
		{ key: 'quantity', label: 'Quantity', type: 'text' },
		{ key: 'deliveryDate', label: 'Delivery date', type: 'date' },
		{ key: 'deliveryAddress', label: 'Delivery address', type: 'text' }
	] as const;

	const timeFormat = new Intl.DateTimeFormat('en-GB', {
		timeZone: 'Europe/Berlin',
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

	const editable = $derived(data.order.status === 'needs_review');
	const issues = $derived<FieldIssue[]>(form?.issues ?? data.order.issues);
	const generalIssues = $derived(issues.filter((issue) => issue.field === null));

	function valueOf(key: OrderField): string {
		const entered = form?.[key];
		if (typeof entered === 'string') return entered;
		const stored = data.order.data[key];
		return stored === null ? '' : String(stored);
	}

	function toneOf(key: OrderField): FieldTone {
		return fieldTone(key, valueOf(key), issues);
	}

	function statusClass(status: OrderStatus): string {
		return `status status-${status.replaceAll('_', '-')}`;
	}

	const showsAttachment = $derived(data.order.email.body.toLowerCase().includes('attached scan'));
	const path = $derived(orderPath(data.events));

	function changesOf(details: Record<string, unknown>): FieldChange[] {
		if (!Array.isArray(details.changes)) return [];
		return details.changes.filter(
			(change): change is FieldChange =>
				typeof change === 'object' &&
				change !== null &&
				'field' in change &&
				'from' in change &&
				'to' in change
		);
	}

	function showValue(value: FieldChange['from']): string {
		return value === null || value === '' ? 'empty' : String(value);
	}

	const extractionChoice = $derived(
		form?.extractionError === 'yes' || form?.extractionError === 'no'
			? form.extractionError
			: data.order.extractionError === true
				? 'yes'
				: data.order.extractionError === false
					? 'no'
					: ''
	);
</script>

<svelte:head>
	<title>Order {data.order.email.subject}</title>
</svelte:head>

<div class="page">
	<a class="back" href={resolve('/')}>Back to orders</a>

	<header class="title">
		<div>
			<h1>{data.order.email.subject}</h1>
			<p>From {data.order.email.from}</p>
		</div>
		<span class={statusClass(data.order.status)}>{STATUS_LABEL[data.order.status]}</span>
	</header>

	{#if data.order.reviewReason}
		<p class="reason">{REVIEW_REASON_LABEL[data.order.reviewReason]}</p>
	{/if}
	{#each generalIssues as issue (issue.message)}
		<p class="reason">{issue.message}</p>
	{/each}
	{#if form?.message}
		<p class="error" role="alert">{form.message}</p>
	{/if}
	{#if data.order.erpOrderId}
		<p class="meta">ERP order {data.order.erpOrderId}</p>
	{/if}

	<div class="columns">
		<section class="email" aria-label="Original email">
			<h2>Original email</h2>
			<p class="meta">
				{timeFormat.format(new Date(data.order.email.receivedAt))}
			</p>
			<pre>{data.order.email.body}</pre>
			{#if showsAttachment}
				<h2 class="attachment-title">Attachment</h2>
				<iframe title="Attached order" src="/samples/klein-werkzeuge-order.pdf"></iframe>
			{/if}
		</section>

		<form
			method="POST"
			action="?/send"
			use:enhance={() => {
				sending = true;
				return async ({ update }) => {
					await update();
					sending = false;
				};
			}}
		>
			<h2>Order fields</h2>
			{#each fields as field (field.key)}
				{@const tone = toneOf(field.key)}
				<label class={tone}>
					<span class="label">
						{field.label}
						<small>{tone === 'optional' ? 'Optional' : 'Required'}</small>
					</span>
					<input
						type={field.type}
						name={field.key}
						value={valueOf(field.key)}
						readonly={!editable}
						inputmode={field.key === 'quantity' ? 'numeric' : undefined}
					/>
					{#each messagesFor(field.key, issues) as message (message)}
						<small class="problem">{message}</small>
					{/each}
				</label>
			{/each}

			{#if editable}
				<fieldset>
					<legend>Was this an extraction error?</legend>
					<label class="choice">
						<input
							type="radio"
							name="extractionError"
							value="yes"
							checked={extractionChoice === 'yes'}
						/>
						Yes, the extraction was wrong
					</label>
					<label class="choice">
						<input
							type="radio"
							name="extractionError"
							value="no"
							checked={extractionChoice === 'no'}
						/>
						No
					</label>
				</fieldset>
				<button type="submit" disabled={sending}>
					{sending ? 'Sending…' : 'Save and send to ERP'}
				</button>
			{:else if data.order.extractionError !== null}
				<p class="meta">
					Extraction error: {data.order.extractionError ? 'yes' : 'no'}
				</p>
			{/if}
		</form>
	</div>

	<div class="record">
		<section class="timeline" aria-label="History">
			<h2>History</h2>
			<ol>
				{#each data.events as event (event.id)}
					<li>
						<div class="event">
							<time>{timeFormat.format(new Date(event.createdAt))}</time>
							<strong>{EVENT_LABEL[event.eventType] ?? event.eventType}</strong>
							<span>{event.actor}</span>
						</div>
						{#if changesOf(event.details).length > 0}
							<ul class="changes">
								{#each changesOf(event.details) as change (change.field)}
									<li>
										{FIELD_LABEL[change.field]}: {showValue(change.from)} → {showValue(change.to)}
									</li>
								{/each}
							</ul>
						{/if}
					</li>
				{/each}
			</ol>
		</section>

		<section class="path" aria-label="Path">
			<h2>Path</h2>
			<ol>
				{#each path as step, index (index)}
					<li class:current={index === path.length - 1}>
						<span class="step">
							{#if step.kind === 'decision'}
								<span class="question">{step.label}</span>
								<span class="answer answer-{step.answer.toLowerCase()}">{step.answer}</span>
							{:else}
								<span class="box">{step.label}</span>
							{/if}
						</span>
					</li>
				{/each}
			</ol>
		</section>
	</div>
</div>

<style>
	.page {
		width: min(1120px, calc(100% - 2rem));
		margin: 0 auto;
		padding: 1.25rem 0 3rem;
	}

	.back {
		color: #0f766e;
		font-size: 0.9rem;
		font-weight: 650;
		text-decoration: none;
	}

	.title {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		margin: 0.8rem 0 1rem;
	}

	h1,
	h2 {
		margin: 0;
	}

	h1 {
		font-size: 1.35rem;
	}

	h2 {
		font-size: 1rem;
	}

	.title p,
	.meta {
		margin: 0.25rem 0 0;
		color: #64748b;
		font-size: 0.88rem;
	}

	.reason,
	.error {
		margin: 0 0 0.6rem;
		padding: 0.7rem 0.85rem;
		border-radius: 8px;
		font-size: 0.92rem;
	}

	.reason {
		background: #fffbeb;
		color: #92400e;
	}

	.error {
		background: #fef2f2;
		color: #b91c1c;
	}

	.columns {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		align-items: start;
	}

	.email,
	form,
	.timeline,
	.path {
		padding: 1rem 1.1rem;
		background: white;
		border: 1px solid #e5e7eb;
		border-radius: 12px;
	}

	.record {
		display: grid;
		grid-template-columns: minmax(0, 1.5fr) minmax(16rem, 0.9fr);
		gap: 1rem;
		align-items: start;
		margin-top: 1rem;
	}

	pre {
		margin: 0.8rem 0 0;
		white-space: pre-wrap;
		font: inherit;
		line-height: 1.5;
	}

	form {
		display: grid;
		gap: 0.8rem;
	}

	label {
		display: grid;
		gap: 0.3rem;
	}

	.label {
		display: flex;
		justify-content: space-between;
		font-size: 0.88rem;
		font-weight: 650;
	}

	.label small,
	.problem {
		font-weight: 550;
	}

	input {
		padding: 0.5rem 0.6rem;
		border: 1px solid #cbd5e1;
		border-radius: 8px;
		font: inherit;
	}

	.valid input {
		border-color: #6ee7b7;
		background: #f0fdf4;
	}

	.invalid input {
		border-color: #fca5a5;
		background: #fef2f2;
	}

	.optional input {
		border-color: #cbd5e1;
		background: #f8fafc;
		color: #475569;
	}

	.valid .label {
		color: #065f46;
	}

	.invalid .label,
	.problem {
		color: #b91c1c;
	}

	.optional .label {
		color: #64748b;
	}

	input[readonly] {
		color: #0f172a;
	}

	fieldset {
		margin: 0;
		padding: 0.75rem 0.85rem;
		border: 1px solid #e5e7eb;
		border-radius: 8px;
	}

	legend {
		padding: 0 0.3rem;
		font-size: 0.88rem;
		font-weight: 650;
	}

	.choice {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.35rem;
		font-size: 0.92rem;
	}

	button {
		padding: 0.6rem 0.9rem;
		border: 0;
		border-radius: 8px;
		background: #0f766e;
		color: white;
		font: inherit;
		font-weight: 650;
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.7;
		cursor: progress;
	}

	.path ol {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.path li {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		padding: 0;
		border: 0;
	}

	.step {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
	}

	.path li::after {
		content: '↓';
		color: #94a3b8;
		font-size: 0.9rem;
		line-height: 1;
	}

	.path li:last-child::after {
		content: none;
	}

	.box,
	.question {
		display: inline-block;
		min-width: 12rem;
		padding: 0.45rem 0.7rem;
		border: 2px solid #93c5fd;
		border-radius: 8px;
		background: #eff6ff;
		color: #1e3a8a;
		font-size: 0.8rem;
		font-weight: 650;
		text-align: center;
	}

	.question {
		background: white;
	}

	.answer {
		font-size: 0.78rem;
		font-weight: 700;
	}

	.answer-yes {
		color: #047857;
	}

	.answer-no {
		color: #b91c1c;
	}

	.current .box,
	.current .question {
		border-color: #0f766e;
		box-shadow: 0 0 0 3px #ccfbf1;
	}

	ol {
		margin: 0.8rem 0 0;
		padding: 0;
		list-style: none;
	}

	.attachment-title {
		margin-top: 1.2rem;
	}

	iframe {
		width: 100%;
		height: 28rem;
		margin-top: 0.7rem;
		border: 1px solid #e5e7eb;
		border-radius: 8px;
	}

	.event {
		display: grid;
		grid-template-columns: 8.5rem 1fr auto;
		gap: 0.75rem;
	}

	li {
		padding: 0.55rem 0;
		border-top: 1px solid #f1f5f9;
		font-size: 0.9rem;
	}

	.changes {
		margin: 0.35rem 0 0;
		padding-left: 1.1rem;
		color: #334155;
	}

	time,
	li span {
		color: #64748b;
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

	@media (max-width: 800px) {
		.columns,
		.record {
			grid-template-columns: 1fr;
		}

		.event {
			grid-template-columns: 1fr;
			gap: 0.15rem;
		}
	}
</style>
