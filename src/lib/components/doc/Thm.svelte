<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		label = 'Definition',
		name = '',
		children
	}: { label?: string; name?: string; children: Snippet } = $props();
</script>

<div class="thm">
	<span class="thm-label">{label}</span>{#if name}<em class="thm-name">({name})</em>{/if}
	{@render children()}
</div>

<style>
	.thm-name {
		font-style: normal;
		font-family: var(--font-ui);
		font-size: 0.8rem;
		color: var(--ink-faint);
		margin-left: 0.1rem;
	}
	.thm :global(p:first-of-type) {
		display: inline;
	}
	.thm :global(p:last-child) {
		margin-bottom: 0;
	}
</style>
