<script lang="ts">
	import katex from 'katex';

	let { tex, display = false }: { tex: string; display?: boolean } = $props();
	const html = $derived(katex.renderToString(tex, { displayMode: display, throwOnError: false }));
</script>

{#if display}
	<div class="m-display">{@html html}</div>
{:else}
	<span class="m-inline">{@html html}</span>
{/if}

<style>
	.m-display {
		overflow-x: auto;
		margin: 1rem 0;
	}
</style>
