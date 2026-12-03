<script lang="ts">
	/**
	 * The first k persistence-landscape layers λ1 ≥ λ2 ≥ … of a diagram, drawn at the width of
	 * the container. λ1 is shaded; the key sits under the plot.
	 */
	import { landscapeLayers, type Pair } from '#lib/tda/index.js';

	interface Props {
		pairs: Pair[];
		k?: number;
		width?: number;
		height?: number;
		max?: number | null;
	}
	let { pairs, k = 4, width = 420, height = 150, max = null }: Props = $props();

	let cw = $state(0);
	const Wd = $derived(cw > 0 ? cw : width);
	const m = { l: 10, r: 10, t: 10, b: 20 };
	const fin = $derived(pairs.filter((p) => Number.isFinite(p.death)));
	const hi = $derived(max ?? Math.max(1e-9, ...fin.map((p) => p.death)) * 1.02);
	const grid = $derived(Array.from({ length: 240 }, (_, i) => (i / 239) * hi));
	const layers = $derived(landscapeLayers(fin, grid, k));
	const top = $derived(Math.max(1e-12, ...layers.flat()) * 1.12);
	const x = (v: number) => m.l + (v / hi) * (Wd - m.l - m.r);
	const y = (v: number) => height - m.b - (v / top) * (height - m.t - m.b);
	const colors = [
		'var(--gold-bright)',
		'var(--rose)',
		'var(--violet)',
		'var(--blue)',
		'var(--teal)'
	];
	const path = (L: number[]) =>
		L.map((v, i) => `${i ? 'L' : 'M'}${x(grid[i]).toFixed(1)},${y(v).toFixed(1)}`).join('');
	const area = (L: number[]) =>
		`${path(L)}L${x(grid[grid.length - 1]).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;
	const fmt = (v: number) =>
		v === 0 ? '0' : v < 0.01 ? v.toExponential(0).replace('e-', 'e−') : String(+v.toPrecision(2));
	const shown = $derived(layers.filter((L) => L.some((v) => v > 0)).length);
</script>

<div class="lp" bind:clientWidth={cw}>
	<svg
		viewBox="0 0 {Wd} {height}"
		width={Wd}
		{height}
		role="img"
		aria-label="Persistence landscape"
	>
		<line x1={m.l} x2={Wd - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--line)" />
		{#each layers as L, i (i)}
			{#if i === 0}
				<path d={area(L)} fill="var(--gold-soft)" stroke="none" />
			{/if}
			<path
				d={path(L)}
				fill="none"
				stroke={colors[i % colors.length]}
				stroke-width={i === 0 ? 1.6 : 1.15}
				stroke-linejoin="round"
				opacity={i === 0 ? 1 : 0.9}
			/>
		{/each}
		<text x={m.l} y={height - 5} class="tick">0</text>
		<text x={Wd - m.r} y={height - 5} class="tick" text-anchor="end">{fmt(hi)}</text>
	</svg>
	{#if shown > 1}
		<div class="key ui">
			{#each layers.slice(0, shown) as _, i (i)}
				<span><i style:background={colors[i % colors.length]}></i>λ<sub>{i + 1}</sub></span>
			{/each}
		</div>
	{/if}
</div>

<style>
	.lp {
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
	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.9rem;
		justify-content: center;
		font-size: 0.7rem;
		color: var(--ink-dim);
		margin-top: 0.15rem;
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.key i {
		width: 0.85rem;
		height: 2px;
		border-radius: 1px;
	}
	sub {
		font-size: 0.75em;
	}
</style>
