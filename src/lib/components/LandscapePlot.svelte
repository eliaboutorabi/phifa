<script lang="ts">
	import { landscapeLayers, type Pair } from '#lib/tda/index.js';

	interface Props {
		pairs: Pair[];
		k?: number;
		width?: number;
		height?: number;
		max?: number | null;
	}
	let { pairs, k = 4, width = 420, height = 170, max = null }: Props = $props();
	const m = { l: 34, r: 10, t: 10, b: 22 };
	const fin = $derived(pairs.filter((p) => Number.isFinite(p.death)));
	const hi = $derived(max ?? Math.max(1e-9, ...fin.map((p) => p.death)) * 1.02);
	const grid = $derived(Array.from({ length: 220 }, (_, i) => (i / 219) * hi));
	const layers = $derived(landscapeLayers(fin, grid, k));
	const top = $derived(Math.max(1e-12, ...layers.flat()) * 1.1);
	const x = (v: number) => m.l + (v / hi) * (width - m.l - m.r);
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
</script>

<svg viewBox="0 0 {width} {height}" width="100%" role="img" aria-label="Persistence landscape">
	<line x1={m.l} x2={width - m.r} y1={height - m.b} y2={height - m.b} stroke="var(--line)" />
	{#each layers as L, i (i)}
		<path
			d={path(L)}
			fill={i === 0 ? 'var(--gold-soft)' : 'none'}
			stroke={colors[i % colors.length]}
			stroke-width={i === 0 ? 1.6 : 1.1}
		/>
	{/each}
	{#each layers as _, i (i)}
		<text
			x={width - m.r - 4}
			y={m.t + 10 + i * 11}
			text-anchor="end"
			class="tick"
			fill={colors[i % colors.length]}
		>
			λ{i + 1}
		</text>
	{/each}
	<text x={m.l} y={height - 6} class="tick">0</text>
	<text x={width - m.r} y={height - 6} class="tick" text-anchor="end">{hi.toPrecision(2)}</text>
</svg>

<style>
	.tick {
		font-family: var(--font-ui);
		font-size: 9px;
		fill: var(--ink-faint);
	}
</style>
