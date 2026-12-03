<script lang="ts">
	import type { Pair } from '#lib/tda/index.js';

	interface Props {
		h0?: Pair[];
		h1?: Pair[];
		eps?: number | null;
		max?: number | null;
		width?: number;
		maxBars?: number;
		title?: string;
		/** draw essential classes (death = ∞) as bars running off the right edge */
		essential?: boolean;
	}
	let {
		h0 = [],
		h1 = [],
		eps = null,
		max = null,
		width = 420,
		maxBars = 40,
		title = 'Barcode',
		essential = false
	}: Props = $props();

	const m = { l: 30, r: 10, t: 8, b: 22 };
	const bars = $derived.by(() => {
		const byLen = (a: Pair, b: Pair) => b.death - b.birth - (a.death - a.birth);
		const keep = (p: Pair) => Number.isFinite(p.death) || (essential && p.birth > 0);
		const f0 = h0.filter(keep).sort(byLen).slice(0, maxBars);
		const f1 = h1.filter(keep).sort(byLen).slice(0, maxBars);
		return [...f1.map((p) => ({ p, dim: 1 })), ...f0.map((p) => ({ p, dim: 0 }))];
	});
	const top = $derived(
		max ??
			Math.max(1e-9, ...bars.map((b) => (Number.isFinite(b.p.death) ? b.p.death : b.p.birth))) *
				1.05
	);
	const end = (p: Pair) => (Number.isFinite(p.death) ? p.death : top);
	const rowH = 5;
	const H = $derived(m.t + m.b + bars.length * rowH + 8);
	const x = (v: number) => m.l + (v / top) * (width - m.l - m.r);
	const n1 = $derived(bars.filter((b) => b.dim === 1).length);
</script>

<svg viewBox="0 0 {width} {H}" width="100%" role="img" aria-label={title}>
	{#each bars as b, i (i)}
		<line
			x1={x(b.p.birth)}
			x2={x(end(b.p))}
			y1={m.t + i * rowH + (b.dim === 0 ? 8 : 0)}
			y2={m.t + i * rowH + (b.dim === 0 ? 8 : 0)}
			stroke={b.dim === 1 ? 'var(--rose)' : 'var(--teal)'}
			stroke-width="3"
			stroke-linecap="round"
			opacity={eps != null && b.p.birth > eps ? 0.25 : 0.9}
			stroke-dasharray={Number.isFinite(b.p.death) ? null : '6 2'}
		/>
	{/each}
	{#if n1 > 0}
		<text x="2" y={m.t + 4} class="tick">H₁</text>
	{/if}
	{#if bars.length > n1}
		<text x="2" y={m.t + n1 * rowH + 12} class="tick">H₀</text>
	{/if}
	{#if eps != null}
		<line
			x1={x(eps)}
			x2={x(eps)}
			y1={m.t - 4}
			y2={H - m.b + 2}
			stroke="var(--gold)"
			stroke-dasharray="2 3"
		/>
	{/if}
	<line x1={m.l} x2={width - m.r} y1={H - m.b + 4} y2={H - m.b + 4} stroke="var(--line)" />
	{#each [0, 0.5, 1] as f (f)}
		<text x={x(f * top)} y={H - 6} class="tick" text-anchor="middle">
			{(f * top).toPrecision(2)}
		</text>
	{/each}
</svg>

<style>
	.tick {
		font-family: var(--font-ui);
		font-size: 9px;
		fill: var(--ink-faint);
	}
</style>
