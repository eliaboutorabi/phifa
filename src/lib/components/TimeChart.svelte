<script lang="ts">
	/**
	 * Time-series chart (SVG) with optional log scale, shaded band, event
	 * markers and a draggable cursor. Dates are ISO strings.
	 */
	import { scaleLinear, scaleLog, scaleUtc } from 'd3-scale';
	import { line as d3line, area as d3area } from 'd3-shape';

	interface Series {
		values: (number | null)[];
		color: string;
		label: string;
		width?: number;
		dash?: string;
		opacity?: number;
	}
	interface Props {
		dates: string[];
		series: Series[];
		band?: { lo: number[]; hi: number[]; color: string; label: string } | null;
		events?: Record<string, string>;
		cursor?: number;
		log?: boolean;
		height?: number;
		width?: number;
		ylabel?: string;
		oncursor?: (i: number) => void;
		range?: [number, number] | null; // index range shown
	}
	let {
		dates,
		series,
		band = null,
		events = {},
		cursor = -1,
		log = false,
		height = 220,
		width = 900,
		ylabel = '',
		oncursor,
		range = null
	}: Props = $props();

	// drawn at the container's width, so tick labels keep their size on a phone
	let cw = $state(0);
	const W = $derived(cw > 0 ? cw : width);
	const H = $derived(Math.round(height * Math.min(1, Math.max(0.8, W / 700))));
	// the same left margin on every chart of a stack, so their time axes line up
	const m = $derived({ l: W < 520 ? 50 : 54, r: 10, t: 10, b: 22 });
	const t = $derived(dates.map((d) => new Date(d + 'T00:00:00Z')));
	const lo = $derived(range ? range[0] : 0);
	const hiI = $derived(range ? range[1] : dates.length - 1);

	const yDomain = $derived.by(() => {
		let a = Infinity,
			b = -Infinity;
		const take = (v: number | null) => {
			if (v == null || !Number.isFinite(v) || (log && v <= 0)) return;
			a = Math.min(a, v);
			b = Math.max(b, v);
		};
		for (const s of series) for (let i = lo; i <= hiI; i++) take(s.values[i]);
		if (band) for (let i = lo; i <= hiI; i++) (take(band.lo[i]), take(band.hi[i]));
		if (!Number.isFinite(a)) return [0, 1];
		return log ? [a * 0.9, b * 1.1] : [a - 0.05 * (b - a), b + 0.05 * (b - a)];
	});
	const xs = $derived(
		scaleUtc()
			.domain([t[lo], t[hiI]])
			.range([m.l, W - m.r])
	);
	const ys = $derived(
		log
			? scaleLog()
					.domain(yDomain)
					.range([H - m.b, m.t])
			: scaleLinear()
					.domain(yDomain)
					.range([H - m.b, m.t])
					.nice()
	);

	function pathFor(vals: (number | null)[]) {
		const gen = d3line<number>()
			.defined((i) => vals[i] != null && Number.isFinite(vals[i]!) && (!log || vals[i]! > 0))
			.x((i) => xs(t[i]))
			.y((i) => ys(vals[i]!));
		const idx: number[] = [];
		// thin long series to ~2 px per point
		const step = Math.max(1, Math.floor((hiI - lo) / (W * 1.5)));
		for (let i = lo; i <= hiI; i += step) idx.push(i);
		return gen(idx) ?? '';
	}
	const bandPath = $derived.by(() => {
		if (!band) return '';
		const step = Math.max(1, Math.floor((hiI - lo) / (W * 1.5)));
		const idx: number[] = [];
		for (let i = lo; i <= hiI; i += step) idx.push(i);
		return (
			d3area<number>()
				.defined((i) => band.lo[i] > 0 || !log)
				.x((i) => xs(t[i]))
				.y0((i) => ys(band.lo[i]))
				.y1((i) => ys(band.hi[i]))(idx) ?? ''
		);
	});
	// d3 log scales return every 1..9 x 10^k tick; keep 1, 2, 5 (or only powers of ten if crowded)
	const yTicks = $derived.by(() => {
		if (!log) return ys.ticks(5);
		const lead = (v: number) => v / 10 ** Math.floor(Math.log10(v) + 1e-9);
		const all = ys.ticks();
		let t = all.filter((v) => [1, 2, 5].some((x) => Math.abs(lead(v) - x) < 1e-6));
		if (t.length > 6) t = t.filter((v) => Math.abs(lead(v) - 1) < 1e-6);
		if (t.length < 3) {
			const k = Math.ceil(all.length / 4);
			t = all.filter((_, i) => i % k === 0);
		}
		return t;
	});
	const xTicks = $derived(xs.ticks(W < 480 ? 4 : W < 760 ? 6 : 8));
	const fmtY = (v: number) =>
		Math.abs(v) >= 1000
			? Math.round(v).toLocaleString('en-US')
			: Math.abs(v) < 0.01 && v !== 0
				? v.toExponential(0)
				: String(+v.toPrecision(3));

	let svg: SVGSVGElement;
	let dragging = false;
	function pick(e: PointerEvent) {
		if (!oncursor) return;
		const r = svg.getBoundingClientRect();
		const px = ((e.clientX - r.left) / r.width) * W;
		const d = xs.invert(Math.max(m.l, Math.min(W - m.r, px)));
		// binary search
		let a = lo,
			b = hiI;
		while (b - a > 1) {
			const c = (a + b) >> 1;
			if (t[c] < d) a = c;
			else b = c;
		}
		oncursor(Math.abs(+t[a] - +d) < Math.abs(+t[b] - +d) ? a : b);
	}
</script>

<div class="tc" bind:clientWidth={cw}>
	<svg
		bind:this={svg}
		viewBox="0 0 {W} {H}"
		width={W}
		height={H}
		role="img"
		aria-label={ylabel || 'time series'}
		style:cursor={oncursor ? 'crosshair' : 'default'}
		style:touch-action="pan-y"
		onpointerdown={(e) => {
			if (!oncursor) return;
			dragging = true;
			svg.setPointerCapture?.(e.pointerId);
			pick(e);
		}}
		onpointermove={(e) => dragging && pick(e)}
		onpointerup={() => (dragging = false)}
		onpointercancel={() => (dragging = false)}
	>
		{#each yTicks as v (v)}
			<line
				x1={m.l}
				x2={W - m.r}
				y1={ys(v)}
				y2={ys(v)}
				stroke="var(--line-faint)"
				stroke-width="0.6"
			/>
			<text x={m.l - 6} y={ys(v) + 3} class="tick" text-anchor="end">{fmtY(v)}</text>
		{/each}
		{#each xTicks as d (+d)}
			<text x={xs(d)} y={H - 6} class="tick" text-anchor="middle">{d.getUTCFullYear()}</text>
		{/each}
		{#each Object.entries(events) as [name, d] (name)}
			{@const dt = new Date(d + 'T00:00:00Z')}
			{#if dt >= t[lo] && dt <= t[hiI]}
				<line
					x1={xs(dt)}
					x2={xs(dt)}
					y1={m.t}
					y2={H - m.b}
					stroke="var(--ink-ghost)"
					stroke-dasharray="2 3"
				>
					<title>{name.replace('(-', '(−')}</title>
				</line>
			{/if}
		{/each}
		{#if band}
			<path d={bandPath} fill={band.color} stroke="none" />
		{/if}
		{#each series as s (s.label)}
			<path
				d={pathFor(s.values)}
				fill="none"
				stroke={s.color}
				stroke-width={s.width ?? 1.2}
				stroke-dasharray={s.dash ?? ''}
				opacity={s.opacity ?? 1}
			/>
		{/each}
		{#if cursor >= lo && cursor <= hiI}
			<line
				x1={xs(t[cursor])}
				x2={xs(t[cursor])}
				y1={m.t}
				y2={H - m.b}
				stroke="var(--gold-bright)"
				stroke-width="1.2"
			/>
		{/if}
		{#if ylabel}
			<text
				x="11"
				y={(H - m.b + m.t) / 2}
				class="lab"
				text-anchor="middle"
				transform="rotate(-90 11 {(H - m.b + m.t) / 2})"
			>
				{ylabel}
			</text>
		{/if}
	</svg>
</div>
<div class="legend ui" style:padding-left="{m.l}px">
	{#each series as s (s.label)}
		<span><i class="legend-swatch" style:background={s.color}></i>{s.label}</span>
	{/each}
	{#if band}
		<span>
			<i class="legend-swatch" style:background={band.color} style:height="8px"></i>{band.label}
		</span>
	{/if}
</div>

<style>
	.tick {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-faint);
	}
	.lab {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-dim);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.1rem;
		color: var(--ink-dim);
		font-size: 0.74rem;
		line-height: 1.45;
		margin: 0.15rem 0 0.35rem;
	}
	.tc {
		width: 100%;
	}
	.tc svg {
		display: block;
		width: 100%;
		height: auto;
		user-select: none;
		-webkit-user-select: none;
	}
</style>
