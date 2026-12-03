<script lang="ts">
	import type { Pair } from '#lib/tda/index.js';

	interface Props {
		h0?: Pair[];
		h1?: Pair[];
		ghost?: Pair[]; // e.g. a null-model diagram drawn faintly
		eps?: number | null;
		max?: number | null;
		size?: number;
		onselect?: (p: Pair | null) => void;
		selected?: Pair | null;
		title?: string;
		ghostLabel?: string;
	}
	let {
		h0 = [],
		h1 = [],
		ghost = [],
		eps = null,
		max = null,
		size = 300,
		onselect,
		selected = null,
		title = 'Persistence diagram',
		ghostLabel = 'null'
	}: Props = $props();

	const m = { l: 40, r: 12, t: 14, b: 34 };
	const finiteMax = $derived.by(() => {
		if (max) return max;
		const vals = [...h0, ...h1, ...ghost]
			.filter((p) => Number.isFinite(p.death))
			.map((p) => p.death);
		return (vals.length ? Math.max(...vals) : 1) * 1.08;
	});
	const W = $derived(size - m.l - m.r);
	const x = (v: number) => m.l + (v / finiteMax) * W;
	const y = (v: number) => m.t + W - (Math.min(v, finiteMax) / finiteMax) * W;
	const ticks = $derived([0, 0.25, 0.5, 0.75, 1].map((f) => f * finiteMax));
	const fmt = (v: number) => (v === 0 ? '0' : v < 0.01 ? v.toExponential(0) : v.toPrecision(2));
</script>

<svg
	viewBox="0 0 {size} {size}"
	width="100%"
	style:max-width="{size}px"
	role="img"
	aria-label={title}
>
	<rect x={m.l} y={m.t} width={W} height={W} fill="var(--plot-bg)" stroke="var(--line-faint)" />
	{#each ticks as t (t)}
		<line x1={x(t)} x2={x(t)} y1={m.t} y2={m.t + W} stroke="var(--line-faint)" stroke-width="0.5" />
		<line x1={m.l} x2={m.l + W} y1={y(t)} y2={y(t)} stroke="var(--line-faint)" stroke-width="0.5" />
		<text x={x(t)} y={m.t + W + 14} class="tick" text-anchor="middle">{fmt(t)}</text>
		<text x={m.l - 5} y={y(t) + 3} class="tick" text-anchor="end">{fmt(t)}</text>
	{/each}
	<line
		x1={x(0)}
		y1={y(0)}
		x2={x(finiteMax)}
		y2={y(finiteMax)}
		stroke="var(--ink-ghost)"
		stroke-dasharray="3 3"
	/>
	{#if eps != null}
		<path
			d="M{x(0)},{y(eps)} L{x(eps)},{y(eps)} L{x(eps)},{y(finiteMax)}"
			fill="none"
			stroke="var(--gold)"
			stroke-width="0.8"
			stroke-dasharray="2 3"
		/>
		<rect x={x(0)} y={m.t} width={x(eps) - x(0)} height={y(eps) - m.t} fill="var(--gold-soft)" />
	{/if}
	{#each ghost as p, i (i)}
		{#if Number.isFinite(p.death)}
			<circle
				cx={x(p.birth)}
				cy={y(p.death)}
				r="2.3"
				fill="none"
				stroke="var(--ink-faint)"
				stroke-width="0.8"
			/>
		{/if}
	{/each}
	{#each h0 as p, i (i)}
		{#if Number.isFinite(p.death)}
			<circle cx={x(p.birth)} cy={y(p.death)} r="3" fill="var(--teal)" opacity="0.85" />
		{/if}
	{/each}
	{#each h1 as p, i (i)}
		{#if Number.isFinite(p.death)}
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<circle
				cx={x(p.birth)}
				cy={y(p.death)}
				r={selected === p ? 6 : 4}
				fill="var(--rose)"
				stroke={selected === p ? 'var(--ink-bright)' : 'none'}
				role="button"
				tabindex="-1"
				style:cursor={onselect ? 'pointer' : 'default'}
				onclick={() => onselect?.(selected === p ? null : p)}
			/>
		{/if}
	{/each}
	<text x={m.l + W / 2} y={size - 4} class="lab" text-anchor="middle">birth</text>
	<text
		x="10"
		y={m.t + W / 2}
		class="lab"
		text-anchor="middle"
		transform="rotate(-90 10 {m.t + W / 2})"
	>
		death
	</text>
	<g transform="translate({m.l + 8},{m.t + 12})">
		<circle r="3" fill="var(--teal)" /><text x="7" y="3" class="tick">H₀</text>
		<circle cx="34" r="3.5" fill="var(--rose)" /><text x="41" y="3" class="tick">H₁</text>
		{#if ghost.length}
			<circle cx="68" r="2.3" fill="none" stroke="var(--ink-faint)" /><text
				x="75"
				y="3"
				class="tick"
			>
				{ghostLabel}
			</text>
		{/if}
	</g>
</svg>

<style>
	.tick {
		font-family: var(--font-ui);
		font-size: 9px;
		fill: var(--ink-faint);
	}
	.lab {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-dim);
		letter-spacing: 0.05em;
	}
</style>
