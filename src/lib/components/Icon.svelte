<script lang="ts">
	/**
	 * A HugeIcons icon (Stroke Rounded, from @hugeicons/core-free-icons), rendered as plain SVG so
	 * that it is part of the prerendered HTML rather than filled in after hydration.
	 */
	type IconData = readonly (readonly [string, { readonly [key: string]: string | number }])[];
	interface Props {
		icon: IconData;
		size?: number | string;
		strokeWidth?: number;
		class?: string;
		label?: string;
	}
	let { icon, size = 18, strokeWidth = 1.6, class: cls = '', label }: Props = $props();

	const kebab = (k: string) => k.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
	const parts = $derived(
		icon.map(([tag, attrs]) => {
			const a: Record<string, string | number> = {};
			for (const [k, v] of Object.entries(attrs)) {
				if (k === 'key') continue;
				a[kebab(k)] = k === 'strokeWidth' ? strokeWidth : v;
			}
			return { tag, a };
		})
	);
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	class="ico {cls}"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	focusable="false"
>
	{#each parts as p, i (i)}
		<svelte:element this={p.tag} {...p.a} />
	{/each}
</svg>

<style>
	.ico {
		flex: none;
		display: inline-block;
		vertical-align: -0.18em;
	}
</style>
