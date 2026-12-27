<script lang="ts">
	let count = $state(0);
</script>

<main>
	<h1>Bible a Year</h1>
	<p>Aplicación web estática hecha con SvelteKit y Bun.</p>
	<button onclick={() => count++}>Contador: {count}</button>
</main>

<style>
	main {
		display: grid;
		place-content: center;
		gap: 1rem;
		min-height: 100dvh;
		font-family: system-ui, sans-serif;
		text-align: center;
	}

	button {
		padding: 0.5rem 1rem;
		border: 1px solid currentColor;
		border-radius: 0.5rem;
		background: none;
		cursor: pointer;
	}
</style>
