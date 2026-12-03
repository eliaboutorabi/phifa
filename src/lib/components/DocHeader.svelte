<script lang="ts">
	let { eyebrow = '', title, subtitle = '' }: { eyebrow?: string; title: string; subtitle?: string } = $props();
</script>

<header class="plate doc-head">
	{#if eyebrow}<p class="eyebrow">{eyebrow}</p>{/if}
	<h1>{title}</h1>
	{#if subtitle}<p class="lede">{subtitle}</p>{/if}
	<div class="rule"></div>
</header>

<style>
	.doc-head {
		padding-top: 3.5rem;
		margin-bottom: 1.5rem;
	}
	h1 {
		font-size: clamp(1.8rem, 3.6vw, 2.8rem);
		margin: 0.4rem 0 0.8rem;
	}
	.rule {
		height: 1px;
		background: linear-gradient(90deg, var(--line-strong), transparent);
		margin-top: 1.5rem;
	}
</style>
