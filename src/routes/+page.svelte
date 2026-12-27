<script lang="ts">
	let count = $state(0);
</script>

<main class="hero min-h-dvh">
	<div class="hero-content text-center">
		<div class="max-w-md space-y-4">
			<h1 class="text-4xl font-bold">Bible a Year</h1>
			<p class="opacity-70">Aplicación web estática hecha con SvelteKit, Bun y DaisyUI.</p>
			<button class="btn btn-primary" onclick={() => count++}>Contador: {count}</button>
		</div>
	</div>
</main>
