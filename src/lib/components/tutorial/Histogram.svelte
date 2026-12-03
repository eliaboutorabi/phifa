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

	// drawn at the container's width (type keeps its size); the height follows, within limits
	let cw = $state(0);
	const W = $derived(cw > 0 ? cw : width);
	const H = $derived(Math.round(height * Math.min(1.2, Math.max(0.78, W / width))));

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
			.range([m.l, W - m.r])
	);
	const y = $derived(
		scaleLinear()
			.domain([0, top])
			.range([H - m.b, m.t])
	);
	const bw = $derived((W - m.l - m.r) / bins);
	const fmt = (v: number) =>
		Math.abs(v) >= 10 ? v.toFixed(0) : Number(v.toPrecision(2)).toString();
	// about one tick per 55 px, so labels never touch on a narrow panel
	const nt = $derived(Math.max(2, Math.min(6, Math.floor((W - m.l - m.r) / 55))));
	const ticks = $derived(discrete ? x.ticks(nt).filter((t) => Number.isInteger(t)) : x.ticks(nt));
</script>

<div class="hist" bind:clientWidth={cw}>
	<svg viewBox="0 0 {W} {H}" width={W} height={H} role="img" aria-label={label}>
		{#each counts as c, k (k)}
			{#if c > 0}
				<rect
					x={m.l + k * bw + 0.5}
					y={y(c)}
					width={Math.max(0.5, bw - 1)}
					height={H - m.b - y(c)}
					fill={color}
					opacity="0.75"
					rx="1"
				/>
			{/if}
		{/each}
		<line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--line-strong)" />
		{#each ticks as t (t)}
			<text x={x(t)} y={H - m.b + 13} text-anchor="middle" class="tick">{fmt(t)}</text>
		{/each}
		{#if reference != null}
			<line
				x1={m.l}
				x2={W - m.r}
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
				y2={H - m.b}
				stroke="var(--rose)"
				stroke-width="2"
			/>
			<text
				x={x(observed)}
				y={m.t - 6}
				text-anchor={x(observed) > W * 0.7 ? 'end' : x(observed) < W * 0.3 ? 'start' : 'middle'}
				class="obs"
			>
				{observedLabel}
			</text>
		{/if}
		{#if xLabel}<text x={(m.l + W - m.r) / 2} y={H - 4} text-anchor="middle" class="axis">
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
