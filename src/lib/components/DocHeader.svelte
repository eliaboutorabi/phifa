<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	type IconData = readonly (readonly [string, { readonly [key: string]: string | number }])[];
	let {
		eyebrow = '',
		title,
		subtitle = '',
		icon = null
	}: { eyebrow?: string; title: string; subtitle?: string; icon?: IconData | null } = $props();
</script>

<header class="plate doc-head">
	{#if eyebrow}<p class="eyebrow">
			{#if icon}<Icon {icon} size={15} />{/if}{eyebrow}
		</p>{/if}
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
