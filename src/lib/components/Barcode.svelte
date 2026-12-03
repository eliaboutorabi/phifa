<script lang="ts">
	/**
	 * Barcode: one bar per persistence pair, H1 (rose) above H0 (teal), longest first. Drawn at
	 * the width of its container, so the type stays the same size on every screen.
	 */
	import type { Pair } from '#lib/tda/index.js';
	import { niceTicks } from '#lib/ticks.js';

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

	let cw = $state(0);
	const Wd = $derived(cw > 0 ? cw : width);
	const m = { l: 26, r: 8, t: 6, b: 20 };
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
	const n1 = $derived(bars.filter((b) => b.dim === 1).length);
	// rows get tighter as the barcode grows, so a long one stays compact
	const rowH = $derived(bars.length > 30 ? 4.5 : bars.length > 14 ? 5.5 : 7);
	const gap = $derived(n1 > 0 && bars.length > n1 ? 7 : 0);
	const rowY = (i: number) => m.t + i * rowH + (i >= n1 ? gap : 0) + rowH / 2;
	const H = $derived(m.t + m.b + bars.length * rowH + gap + 6);
	const x = (v: number) => m.l + (v / top) * (Wd - m.l - m.r);
	const ticks = $derived(niceTicks(top, Wd < 260 ? 3 : 4));
</script>

<div class="bc" bind:clientWidth={cw}>
	<svg viewBox="0 0 {Wd} {H}" width={Wd} height={H} role="img" aria-label={title}>
		{#each ticks.slice(1) as tk (tk.v)}
			<line x1={x(tk.v)} x2={x(tk.v)} y1={m.t - 2} y2={H - m.b + 2} stroke="var(--line-faint)" />
		{/each}
		{#each bars as b, i (i)}
			<line
				x1={x(b.p.birth)}
				x2={Math.max(x(b.p.birth) + 1, x(end(b.p)))}
				y1={rowY(i)}
				y2={rowY(i)}
				stroke={b.dim === 1 ? 'var(--rose)' : 'var(--teal)'}
				stroke-width={Math.max(2, rowH - 2)}
				stroke-linecap="round"
				opacity={eps != null && b.p.birth > eps ? 0.25 : 0.9}
				stroke-dasharray={Number.isFinite(b.p.death) ? null : '6 3'}
			/>
		{/each}
		{#if n1 > 0}
			<text x="0" y={rowY(0) + 3.5} class="dim">H₁</text>
		{/if}
		{#if bars.length > n1}
			<text x="0" y={rowY(n1) + 3.5} class="dim">H₀</text>
		{/if}
		{#if eps != null}
			<line
				x1={x(eps)}
				x2={x(eps)}
				y1={m.t - 4}
				y2={H - m.b + 2}
				stroke="var(--gold)"
				stroke-width="1.2"
				stroke-dasharray="2 3"
			/>
		{/if}
		<line x1={m.l} x2={Wd - m.r} y1={H - m.b + 2} y2={H - m.b + 2} stroke="var(--line)" />
		{#each ticks as tk, i (tk.v)}
			<text x={x(tk.v)} y={H - 5} class="tick" text-anchor={i === 0 ? 'start' : 'middle'}>
				{tk.s}
			</text>
		{/each}
	</svg>
</div>

<style>
	.bc {
		width: 100%;
	}
	svg {
		display: block;
		max-width: 100%;
		height: auto;
		overflow: visible;
	}
	.tick {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.dim {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-dim);
	}
</style>
