<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if data.userEmail}
	<header>
		<div class="brand">
			<span class="mark" aria-hidden="true">AO</span>
			<div>
				<strong>Order intake</strong>
				<span>Handels GmbH</span>
			</div>
		</div>
		<div class="account">
			<span class="email">{data.userEmail}</span>
			<form method="POST" action="/logout">
				<button type="submit">Log out</button>
			</form>
		</div>
	</header>
{/if}

{@render children()}

<style>
	:global(body) {
		margin: 0;
		font-family: 'Segoe UI', system-ui, sans-serif;
		background: #f4f6f8;
		color: #0f172a;
	}

	:global(:focus-visible) {
		outline: 2px solid #0f766e;
		outline-offset: 2px;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 1.25rem;
		background: #0f172a;
		color: white;
	}

	.brand,
	.account {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.mark {
		display: grid;
		width: 2.1rem;
		height: 2.1rem;
		place-items: center;
		border-radius: 8px;
		background: #0f766e;
		font-size: 0.78rem;
		font-weight: 750;
		letter-spacing: 0.04em;
	}

	.brand strong,
	.brand span {
		display: block;
	}

	.brand strong {
		font-size: 0.95rem;
	}

	.brand span,
	.email {
		color: #cbd5e1;
		font-size: 0.8rem;
	}

	button {
		padding: 0.35rem 0.7rem;
		border: 1px solid #334155;
		border-radius: 7px;
		background: transparent;
		color: white;
		font: inherit;
		font-size: 0.85rem;
		cursor: pointer;
	}

	button:hover {
		background: #1e293b;
	}

	@media (max-width: 640px) {
		header {
			align-items: flex-start;
			flex-direction: column;
		}

		.email {
			max-width: 14rem;
			overflow: hidden;
			text-overflow: ellipsis;
		}
	}
</style>
