<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		n = null,
		wide = false,
		children,
		caption
	}: {
		n?: number | string | null;
		wide?: boolean;
		children: Snippet;
		caption?: Snippet;
	} = $props();
</script>

<figure class="fig panel" class:wide-fig={wide}>
	<div class="fig-body">{@render children()}</div>
	{#if caption}
		<figcaption class="figure-caption">
			{#if n != null}<span class="fig-label">Figure {n}.</span>{/if}{@render caption()}
		</figcaption>
	{/if}
</figure>

<style>
	.fig {
		margin: 1.8rem 0;
		padding: 1.1rem 1.2rem 0.9rem;
	}
	.wide-fig {
		margin-inline: calc(-1 * min(8rem, (100vw - var(--measure)) / 2 - 1rem));
	}
	.fig-body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.8rem;
	}
	figcaption {
		border-top: 1px solid var(--line-faint);
		padding-top: 0.6rem;
	}
	@media (max-width: 1100px) {
		.wide-fig {
			margin-inline: 0;
		}
	}
</style>
