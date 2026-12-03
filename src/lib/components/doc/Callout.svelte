<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { InfoIcon, IdeaIcon, WarnIcon, PaperIcon, GoalIcon } from '#lib/icons.js';

	type Kind = 'note' | 'key' | 'warn' | 'paper' | 'goal';
	let {
		kind = 'note',
		title = '',
		children
	}: { kind?: Kind; title?: string; children: Snippet } = $props();
	const icon = $derived(
		{ note: InfoIcon, key: IdeaIcon, warn: WarnIcon, paper: PaperIcon, goal: GoalIcon }[kind]
	);
	const tone = $derived({ note: 'teal', key: '', warn: 'rose', paper: 'violet', goal: '' }[kind]);
</script>

<aside class="callout {tone}">
	<Icon {icon} size={20} />
	<div>
		{#if title}<p class="callout-title">{title}</p>{/if}
		{@render children()}
	</div>
</aside>
