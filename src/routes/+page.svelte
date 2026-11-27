<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Automated Order Processing</title>
</svelte:head>

<main>
	<h1>Automated Order Processing</h1>
	<p>Signed in as {data.userEmail}</p>
	<form method="POST" action="/logout">
		<button type="submit">Log out</button>
	</form>
</main>

<style>
	main {
		max-width: 40rem;
		margin: 2rem auto;
		padding: 0 1rem;
	}

	button {
		padding: 0.45rem 0.8rem;
		border: 1px solid #c5ccd6;
		border-radius: 6px;
		background: white;
		font: inherit;
		cursor: pointer;
	}
</style>
