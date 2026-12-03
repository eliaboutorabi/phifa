<script lang="ts">
	/**
	 * A Ball Mapper graph of a 2-D cloud drawn where it lives: each ball at its centre, coloured
	 * by its outcome rate, edges between balls that share a point, the points underneath.
	 */
	import { scaleLinear } from 'd3-scale';
	import { theme } from '#lib/theme.svelte.js';
	import type { BMGraph } from '#lib/tda/index.js';

	interface Props {
		points: number[][];
		y: number[];
		graph: BMGraph;
		rates: number[];
		eps: number;
		vmax?: number;
		width?: number;
		height?: number;
		showPoints?: boolean;
		showBalls?: boolean;
		region?: { cx: number; cy: number; r: number } | null;
	}
	let {
		points,
		y,
		graph,
		rates,
		eps,
		vmax = 0.6,
		width = 420,
		height = 420,
		showPoints = true,
		showBalls = true,
		region = null
	}: Props = $props();

	const pad = 14;
	const uid = $props.id();
	const sx = (v: number) => pad + v * (width - 2 * pad);
	const sy = (v: number) => height - pad - v * (height - 2 * pad);
	const ramp = $derived(
		theme.palette['ramp-0']
			? [
					theme.palette['ramp-0'],
					theme.palette['ramp-1'],
					theme.palette['ramp-2'],
					theme.palette['ramp-3']
				]
			: ['#24304f', '#5fd6cf', '#f4d79c', '#f28db6']
	);
	const colour = $derived(
		scaleLinear<string>()
			.domain([0, vmax * 0.33, vmax * 0.66, vmax])
			.range(ramp)
			.clamp(true)
	);
	const r = $derived(Math.max(3, Math.min(9, 220 / Math.sqrt(graph.nodes.length + 1) / 3)));
</script>

<svg
	viewBox="0 0 {width} {height}"
	role="img"
	aria-label="Ball Mapper graph drawn in the plane of the data"
>
	<defs>
		<clipPath id="bm-{uid}">
			<rect x={pad} y={pad} width={width - 2 * pad} height={height - 2 * pad} />
		</clipPath>
	</defs>
	<rect
		x={pad}
		y={pad}
		width={width - 2 * pad}
		height={height - 2 * pad}
		fill="var(--plot-bg)"
		stroke="var(--line-faint)"
	/>
	<g clip-path="url(#bm-{uid})">
		{#if showBalls}
			{#each graph.nodes as nd (nd.id)}
				{@const c = points[nd.centre]}
				<circle
					cx={sx(c[0])}
					cy={sy(c[1])}
					r={eps * (width - 2 * pad)}
					fill={colour(rates[nd.id])}
					opacity="0.1"
				/>
			{/each}
		{/if}
	</g>
	{#if showPoints}
		{#each points as p, i (i)}
			<circle
				cx={sx(p[0])}
				cy={sy(p[1])}
				r={y[i] ? 1.9 : 1.2}
				fill={y[i] ? 'var(--rose)' : 'var(--ink-ghost)'}
			/>
		{/each}
	{/if}
	{#if region}
		<circle
			cx={sx(region.cx)}
			cy={sy(region.cy)}
			r={region.r * (width - 2 * pad)}
			fill="none"
			stroke="var(--rose)"
			stroke-dasharray="4 4"
			stroke-width="1.2"
		/>
	{/if}
	{#each graph.links as l (l.source * 100000 + l.target)}
		{@const a = points[graph.nodes[l.source].centre]}
		{@const b = points[graph.nodes[l.target].centre]}
		<line
			x1={sx(a[0])}
			y1={sy(a[1])}
			x2={sx(b[0])}
			y2={sy(b[1])}
			stroke="var(--line-strong)"
			stroke-width="0.8"
		/>
	{/each}
	{#each graph.nodes as nd (nd.id)}
		{@const c = points[nd.centre]}
		<circle
			cx={sx(c[0])}
			cy={sy(c[1])}
			{r}
			fill={colour(rates[nd.id])}
			stroke="var(--bg-0)"
			stroke-width="1"
		>
			<title>{nd.members.length} points · rate {(100 * rates[nd.id]).toFixed(0)}%</title>
		</circle>
	{/each}
</svg>

<style>
	svg {
		width: 100%;
		height: auto;
		display: block;
	}
</style>
