<script lang="ts">
	/**
	 * Persistence diagram: each pair (birth, death) as a point above the diagonal. H0 in teal,
	 * H1 in rose, an optional null-model diagram as hollow rings. The square is drawn at its
	 * real pixel size (up to `size`), so its type stays the same size on every screen.
	 */
	import type { Pair } from '#lib/tda/index.js';
	import { niceTicks } from '#lib/ticks.js';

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

	let cw = $state(0);
	const S = $derived(cw > 0 ? Math.max(180, Math.min(cw, size)) : size);
	const m = { l: 44, r: 10, t: 10, b: 32 };
	const finiteMax = $derived.by(() => {
		if (max) return max;
		const vals = [...h0, ...h1, ...ghost]
			.filter((p) => Number.isFinite(p.death))
			.map((p) => p.death);
		return (vals.length ? Math.max(...vals) : 1) * 1.08;
	});
	const W = $derived(S - m.l - m.r);
	const x = (v: number) => m.l + (v / finiteMax) * W;
	const y = (v: number) => m.t + W - (Math.min(v, finiteMax) / finiteMax) * W;
	const ticks = $derived(niceTicks(finiteMax, S < 240 ? 3 : 4));
	const H = $derived(m.t + W + m.b);
</script>

<div class="pd" bind:clientWidth={cw}>
	<svg
		viewBox="0 0 {S} {H}"
		width={S}
		height={H}
		role="img"
		aria-label={title}
		style:max-width="100%"
	>
		<rect x={m.l} y={m.t} width={W} height={W} fill="var(--plot-bg)" stroke="var(--line-faint)" />
		{#each ticks as t, i (i)}
			{#if i > 0}
				<line x1={x(t.v)} x2={x(t.v)} y1={m.t} y2={m.t + W} stroke="var(--line-faint)" />
				<line x1={m.l} x2={m.l + W} y1={y(t.v)} y2={y(t.v)} stroke="var(--line-faint)" />
			{/if}
			<text x={x(t.v)} y={m.t + W + 13} class="tick" text-anchor="middle">{t.s}</text>
			<text x={m.l - 6} y={y(t.v) + 3.5} class="tick" text-anchor="end">{t.s}</text>
		{/each}
		{#if eps != null}
			<rect
				x={x(0)}
				y={m.t}
				width={Math.max(0, x(eps) - x(0))}
				height={Math.max(0, y(eps) - m.t)}
				fill="var(--gold-soft)"
			/>
			<path
				d="M{x(0)},{y(eps)} L{x(eps)},{y(eps)} L{x(eps)},{m.t}"
				fill="none"
				stroke="var(--gold)"
				stroke-width="1"
				stroke-dasharray="2 3"
			/>
		{/if}
		<line
			x1={x(0)}
			y1={y(0)}
			x2={x(finiteMax)}
			y2={y(finiteMax)}
			stroke="var(--ink-ghost)"
			stroke-dasharray="3 3"
		/>
		{#each ghost as p, i (i)}
			{#if Number.isFinite(p.death)}
				<circle
					cx={x(p.birth)}
					cy={y(p.death)}
					r="2.4"
					fill="none"
					stroke="var(--ink-faint)"
					stroke-width="0.9"
				/>
			{/if}
		{/each}
		{#each h0 as p, i (i)}
			{#if Number.isFinite(p.death)}
				<circle cx={x(p.birth)} cy={y(p.death)} r="2.8" fill="var(--teal)" opacity="0.85" />
			{/if}
		{/each}
		{#each h1 as p, i (i)}
			{#if Number.isFinite(p.death)}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<circle
					class="h1"
					class:pick={!!onselect}
					cx={x(p.birth)}
					cy={y(p.death)}
					r={selected === p ? 6 : 4}
					fill="var(--rose)"
					stroke={selected === p ? 'var(--ink-bright)' : 'var(--bg-0)'}
					stroke-width={selected === p ? 1.5 : 0.8}
					role="button"
					tabindex="-1"
					onclick={() => onselect?.(selected === p ? null : p)}
				/>
			{/if}
		{/each}
		<text x={m.l + W / 2} y={H - 3} class="lab" text-anchor="middle">birth</text>
		<text
			x="10"
			y={m.t + W / 2}
			class="lab"
			text-anchor="middle"
			transform="rotate(-90 10 {m.t + W / 2})"
		>
			death
		</text>
		<!-- the key sits below the diagonal, where no pair can ever be -->
		<g
			transform="translate({m.l + W - (ghost.length ? 76 + ghostLabel.length * 5 : 52)},{m.t +
				W -
				10})"
			class="key"
		>
			<circle r="2.8" fill="var(--teal)" /><text x="7" y="3.5" class="tick">H₀</text>
			<circle cx="32" r="3.4" fill="var(--rose)" /><text x="39" y="3.5" class="tick">H₁</text>
			{#if ghost.length}
				<circle cx="64" r="2.4" fill="none" stroke="var(--ink-faint)" /><text
					x="71"
					y="3.5"
					class="tick"
				>
					{ghostLabel}
				</text>
			{/if}
		</g>
	</svg>
</div>

<style>
	.pd {
		width: 100%;
		max-width: 100%;
	}
	svg {
		display: block;
		height: auto;
		overflow: visible;
	}
	.tick {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.lab {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-dim);
		letter-spacing: 0.03em;
	}
	.h1 {
		transition:
			r 0.2s var(--ease),
			stroke-width 0.2s var(--ease);
	}
	.h1.pick {
		cursor: pointer;
	}
	.h1.pick:hover {
		r: 5.5px;
	}
</style>
