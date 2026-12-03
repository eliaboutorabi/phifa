<script lang="ts">
	/**
	 * Histogram of a null distribution with the observed value marked, or of integer ranks
	 * (set `discrete`). An optional dashed line marks the count a uniform law would give.
	 */
	import { scaleLinear } from 'd3-scale';

	interface Props {
		values: number[];
		observed?: number | null;
		domain?: [number, number] | null;
		bins?: number;
		discrete?: boolean;
		color?: string;
		reference?: number | null;
		xLabel?: string;
		width?: number;
		height?: number;
		label?: string;
		observedLabel?: string;
	}
	let {
		values,
		observed = null,
		domain = null,
		bins = 24,
		discrete = false,
		color = 'var(--ink-faint)',
		reference = null,
		xLabel = '',
		width = 360,
		height = 160,
		label = 'Histogram',
		observedLabel = 'observed'
	}: Props = $props();

	const m = { l: 28, r: 12, t: 16, b: 34 };
	const dom = $derived.by((): [number, number] => {
		if (domain) return domain;
		const v = observed != null ? [...values, observed] : values;
		if (!v.length) return [0, 1];
		const lo = Math.min(...v);
		const hi = Math.max(...v);
		const pad = (hi - lo || 1) * 0.06;
		return [lo - pad, hi + pad];
	});
	const counts = $derived.by(() => {
		const c = new Array(bins).fill(0);
		const w = (dom[1] - dom[0]) / bins;
		for (const v of values) {
			const k = Math.floor((v - dom[0]) / w);
			if (k >= 0 && k < bins) c[k]++;
			else if (k === bins) c[bins - 1]++;
		}
		return c;
	});
	const top = $derived(Math.max(1, ...counts, reference ?? 0) * 1.1);
	const x = $derived(
		scaleLinear()
			.domain(dom)
			.range([m.l, width - m.r])
	);
	const y = $derived(
		scaleLinear()
			.domain([0, top])
			.range([height - m.b, m.t])
	);
	const bw = $derived((width - m.l - m.r) / bins);
	const fmt = (v: number) =>
		Math.abs(v) >= 10 ? v.toFixed(0) : Number(v.toPrecision(2)).toString();
	const ticks = $derived(discrete ? x.ticks(6).filter((t) => Number.isInteger(t)) : x.ticks(5));
</script>

<div class="hist">
	<svg viewBox="0 0 {width} {height}" role="img" aria-label={label}>
		{#each counts as c, k (k)}
			{#if c > 0}
				<rect
					x={m.l + k * bw + 0.5}
					y={y(c)}
					width={Math.max(0.5, bw - 1)}
					height={height - m.b - y(c)}
					fill={color}
					opacity="0.75"
					rx="1"
				/>
			{/if}
		{/each}
		<line
			x1={m.l}
			x2={width - m.r}
			y1={height - m.b}
			y2={height - m.b}
			stroke="var(--line-strong)"
		/>
		{#each ticks as t (t)}
			<text x={x(t)} y={height - m.b + 13} text-anchor="middle" class="tick">{fmt(t)}</text>
		{/each}
		{#if reference != null}
			<line
				x1={m.l}
				x2={width - m.r}
				y1={y(reference)}
				y2={y(reference)}
				stroke="var(--ink-dim)"
				stroke-dasharray="3 4"
			/>
		{/if}
		{#if observed != null}
			<line
				x1={x(observed)}
				x2={x(observed)}
				y1={m.t - 4}
				y2={height - m.b}
				stroke="var(--rose)"
				stroke-width="2"
			/>
			<text
				x={x(observed)}
				y={m.t - 6}
				text-anchor={x(observed) > width * 0.7
					? 'end'
					: x(observed) < width * 0.3
						? 'start'
						: 'middle'}
				class="obs"
			>
				{observedLabel}
			</text>
		{/if}
		{#if xLabel}<text x={(m.l + width - m.r) / 2} y={height - 4} text-anchor="middle" class="axis">
				{xLabel}
			</text>{/if}
	</svg>
</div>

<style>
	.hist {
		width: 100%;
	}
	svg {
		width: 100%;
		height: auto;
		display: block;
		overflow: visible;
	}
	.tick {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.axis {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	.obs {
		font-family: var(--font-ui);
		font-size: 10px;
		font-weight: 600;
		fill: var(--rose);
	}
</style>
