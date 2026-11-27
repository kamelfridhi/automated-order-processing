<script lang="ts">
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Sign in</title>
</svelte:head>

<main>
	<form method="POST">
		<h1>Sign in</h1>

		{#if form?.message}
			<p class="error">{form.message}</p>
		{/if}

		<label>
			Email
			<input type="email" name="email" autocomplete="username" value={form?.email ?? ''} required />
		</label>

		<label>
			Password
			<input type="password" name="password" autocomplete="current-password" required />
		</label>

		<button type="submit">Sign in</button>
	</form>
</main>

<style>
	main {
		min-height: 100vh;
		display: grid;
		place-items: center;
	}

	form {
		display: grid;
		gap: 0.9rem;
		width: min(22rem, calc(100% - 2rem));
		padding: 1.5rem;
		background: white;
		border: 1px solid #d9dee7;
		border-radius: 8px;
	}

	h1 {
		margin: 0;
		font-size: 1.25rem;
	}

	label {
		display: grid;
		gap: 0.3rem;
		font-size: 0.9rem;
	}

	input {
		padding: 0.5rem 0.6rem;
		border: 1px solid #c5ccd6;
		border-radius: 6px;
		font: inherit;
	}

	button {
		padding: 0.55rem 0.8rem;
		border: 0;
		border-radius: 6px;
		background: #0f766e;
		color: white;
		font: inherit;
		cursor: pointer;
	}

	.error {
		margin: 0;
		color: #b91c1c;
		font-size: 0.9rem;
	}
</style>
