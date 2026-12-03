<script lang="ts">
	/**
	 * A small, quiet line chart for the tutorial: thin lines, light axes, optional cursor,
	 * reference lines and a legend under the plot. Colours are CSS variables, so the chart
	 * follows the theme.
	 */
	import { scaleLinear } from 'd3-scale';

	interface Series {
		pts: [number, number][];
		color: string;
		label?: string;
		dash?: string;
		width?: number;
		step?: boolean;
		fill?: string;
		dots?: boolean;
	}
	interface Props {
		series: Series[];
		xDomain?: [number, number] | null;
		yDomain?: [number, number] | null;
		xLabel?: string;
		yLabel?: string;
		width?: number;
		height?: number;
		cursor?: number | null;
		hline?: number | null;
		diag?: boolean;
		legend?: boolean;
		xTicks?: number;
		yTicks?: number;
		label?: string;
	}
	let {
		series,
		xDomain = null,
		yDomain = null,
		xLabel = '',
		yLabel = '',
		width = 420,
		height = 220,
		cursor = null,
		hline = null,
		diag = false,
		legend = true,
		xTicks = 5,
		yTicks = 4,
		label = 'Line chart'
	}: Props = $props();

	// drawn at the container's width (type keeps its size); the height follows, within limits
	let cw = $state(0);
	const W = $derived(cw > 0 ? cw : width);
	const H = $derived(Math.round(height * Math.min(1.2, Math.max(0.78, W / width))));

	const m = { l: 42, r: 12, t: 10, b: 36 };
	const uid = $props.id();
	const clip = `lp-clip-${uid}`;
	const all = $derived(series.flatMap((s) => s.pts));
	const xd = $derived(
		xDomain ??
			([Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))] as [number, number])
	);
	const yd = $derived.by((): [number, number] => {
		if (yDomain) return yDomain;
		const lo = Math.min(0, ...all.map((p) => p[1]));
		const hi = Math.max(1e-9, ...all.map((p) => p[1]));
		const pad = 0.06 * (hi - lo);
		return [lo < 0 ? lo - pad : 0, hi + pad];
	});
	const x = $derived(
		scaleLinear()
			.domain(xd)
			.range([m.l, W - m.r])
	);
	const y = $derived(
		scaleLinear()
			.domain(yd)
			.range([H - m.b, m.t])
	);
	const fmt = (v: number) => {
		const a = Math.abs(v);
		if (a === 0) return '0';
		const s =
			a >= 10
				? v.toFixed(0)
				: a >= 1
					? Number(v.toFixed(1)).toString()
					: Number(v.toPrecision(2)).toString();
		return s.replace('-', '−');
	};
	function path(s: Series): string {
		const p = s.pts;
		if (!p.length) return '';
		let d = `M${x(p[0][0]).toFixed(1)},${y(p[0][1]).toFixed(1)}`;
		for (let i = 1; i < p.length; i++) {
			if (s.step) d += `H${x(p[i][0]).toFixed(1)}`;
			d += `${s.step ? 'V' : 'L'}${s.step ? y(p[i][1]).toFixed(1) : `${x(p[i][0]).toFixed(1)},${y(p[i][1]).toFixed(1)}`}`;
		}
		return d;
	}
	function area(s: Series): string {
		const p = s.pts;
		if (!p.length) return '';
		return `${path(s)}V${y(Math.max(yd[0], 0)).toFixed(1)}H${x(p[0][0]).toFixed(1)}Z`;
	}
</script>

<div class="lp" bind:clientWidth={cw}>
	<svg class="plot" viewBox="0 0 {W} {H}" width={W} height={H} role="img" aria-label={label}>
		<defs>
			<clipPath id={clip}>
				<rect x={m.l} y={m.t - 2} width={W - m.l - m.r} height={H - m.t - m.b + 2} />
			</clipPath>
		</defs>
		<rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="var(--plot-bg)" />
		{#each y.ticks(yTicks) as t (t)}
			<line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line-faint)" />
			<text x={m.l - 6} y={y(t) + 3.5} text-anchor="end" class="tick">{fmt(t)}</text>
		{/each}
		{#each x.ticks(Math.min(xTicks, Math.max(2, Math.floor((W - m.l - m.r) / 55)))) as t (t)}
			<text x={x(t)} y={H - m.b + 14} text-anchor="middle" class="tick">{fmt(t)}</text>
		{/each}
		<line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--line-strong)" />
		{#if diag}
			<line
				x1={x(xd[0])}
				y1={y(yd[0])}
				x2={x(xd[1])}
				y2={y(yd[1])}
				stroke="var(--ink-ghost)"
				stroke-dasharray="3 4"
			/>
		{/if}
		{#if hline != null}
			<line
				x1={m.l}
				x2={W - m.r}
				y1={y(hline)}
				y2={y(hline)}
				stroke="var(--ink-faint)"
				stroke-dasharray="3 4"
			/>
		{/if}
		<g clip-path="url(#{clip})">
			{#each series as s, i (i)}
				{#if s.fill}<path d={area(s)} fill={s.fill} stroke="none" />{/if}
				<path
					d={path(s)}
					fill="none"
					stroke={s.color}
					stroke-width={s.width ?? 1.6}
					stroke-dasharray={s.dash ?? null}
					stroke-linejoin="round"
				/>
				{#if s.dots}
					{#each s.pts as p, k (k)}<circle
							cx={x(p[0])}
							cy={y(p[1])}
							r="3.2"
							fill={s.color}
						/>{/each}
				{/if}
			{/each}
		</g>
		{#if cursor != null}
			<line
				x1={x(cursor)}
				x2={x(cursor)}
				y1={m.t}
				y2={H - m.b}
				stroke="var(--gold)"
				stroke-width="1.2"
			/>
		{/if}
		{#if xLabel}<text x={(m.l + W - m.r) / 2} y={H - 4} text-anchor="middle" class="axis">
				{xLabel}
			</text>{/if}
		{#if yLabel}
			<text
				transform="translate(11 {(m.t + H - m.b) / 2}) rotate(-90)"
				text-anchor="middle"
				class="axis"
			>
				{yLabel}
			</text>
		{/if}
	</svg>
	{#if legend && series.some((s) => s.label)}
		<div class="legend ui">
			{#each series.filter((s) => s.label) as s (s.label)}
				<span>
					<svg width="16" height="4" aria-hidden="true">
						<line
							x1="0"
							x2="16"
							y1="2"
							y2="2"
							stroke={s.color}
							stroke-width="2"
							stroke-dasharray={s.dash ?? null}
						/>
					</svg>{s.label}
				</span>
			{/each}
		</div>
	{/if}
</div>

<style>
	.lp {
		width: 100%;
	}
	.plot {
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
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1rem;
		justify-content: center;
		font-size: 0.72rem;
		color: var(--ink-dim);
		margin-top: 0.3rem;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.legend svg {
		width: 16px;
		overflow: visible;
	}
</style>
