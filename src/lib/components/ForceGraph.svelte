<script lang="ts">
	/**
	 * A Ball Mapper graph on canvas. Nodes are sized by membership and coloured by a value in
	 * [0, vmax]. The force layout runs in a background worker (src/lib/graph.worker.ts) and
	 * depends only on the graph's structure, so recolouring a map does not move it; when the
	 * structure changes the new map grows in from the middle. Nodes can start from given
	 * coordinates (`coords`, e.g. the ball centres), which the layout uses through their first
	 * two principal components. `hidden` fades nodes out without a new layout.
	 */
	import { onMount, untrack } from 'svelte';
	import { scaleLinear, scaleSqrt } from 'd3-scale';
	import { theme } from '#lib/theme.svelte.js';
	import { graphClient } from '#lib/graphClient.js';

	interface GNode {
		id: number;
		size: number;
		value: number;
		label?: string;
		coords?: ArrayLike<number>;
	}
	interface GLink {
		source: number;
		target: number;
		w?: number;
	}
	interface Props {
		nodes: GNode[];
		links: GLink[];
		width?: number;
		height?: number;
		vmax?: number | null;
		valueLabel?: string;
		selected?: number | null;
		onselect?: (id: number | null) => void;
		seed?: number;
		/** largest node radius in px (default: from the number of nodes) */
		maxR?: number | null;
		/** nodes to fade out (no new layout) */
		hidden?: Set<number> | null;
		/** a computation upstream of the graph is running (shows the same quiet indicator) */
		pending?: boolean;
	}
	let {
		nodes,
		links,
		width = 760,
		height = 520,
		vmax = null,
		valueLabel = 'rate',
		selected = null,
		onselect,
		seed = 1,
		maxR = null,
		hidden = null,
		pending = false
	}: Props = $props();

	const uid = $props.id();
	const channel = `fg-${uid}`;
	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let cw = $state(0);
	let dpr = $state(1);
	// on a narrow screen the map is drawn squarer, so it is not a thin strip
	const aspect = $derived(cw > 0 && cw < 560 ? Math.max(height / width, 0.92) : height / width);
	const boxW = $derived(width);
	const boxH = $derived(Math.round(width * aspect));
	const cssH = $derived(cw > 0 ? Math.round(cw * aspect) : 0);

	const top = $derived(vmax ?? Math.max(1e-9, ...nodes.map((n) => n.value)));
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
			.domain([0, top * 0.33, top * 0.66, top])
			.range(ramp)
			.clamp(true)
	);
	const radius = $derived(
		scaleSqrt()
			.domain([0, Math.max(1, ...nodes.map((n) => n.size))])
			.range([1.5, maxR ?? Math.max(5, Math.min(22, 620 / Math.sqrt(nodes.length + 1)))])
	);

	// ---- layout (in the worker) ------------------------------------------------------------
	// The layout depends only on the graph's structure (ids, sizes, links) and the box.
	const structure = $derived.by(() => {
		let h = 0;
		for (const l of links) h = (h * 31 + l.source * 7919 + l.target) % 2147483647;
		return `${nodes.map((n) => `${n.id}:${n.size}`).join('|')}#${links.length}:${h}#${boxW}x${boxH}#${seed}`;
	});
	interface Lay {
		key: string;
		ids: number[];
		at: Map<number, number>;
		x: Float64Array;
		y: Float64Array;
		r: Float64Array;
		links: [number, number, number][];
		dn: Float64Array; // distance from the middle, 0..1, for the entrance
	}
	let lay = $state.raw<Lay | null>(null);
	let waiting = $state(false);
	let mounted = $state(false);

	$effect(() => {
		const key = structure;
		if (!mounted) return;
		untrack(() => requestLayout(key));
	});

	function requestLayout(key: string) {
		if (lay?.key === key) return;
		const ns = nodes;
		const ls = links;
		const at = new Map(ns.map((n, i) => [n.id, i]));
		const pairs: [number, number][] = [];
		const kept: [number, number, number][] = [];
		for (const l of ls) {
			const a = at.get(l.source);
			const b = at.get(l.target);
			if (a == null || b == null) continue;
			pairs.push([a, b]);
			kept.push([a, b, l.w ?? 1]);
		}
		const rad = radius;
		const coords = ns.every((n) => n.coords) ? ns.map((n) => Array.from(n.coords!)) : null;
		waiting = true;
		graphClient().layout(
			channel,
			{
				r: ns.map((n) => rad(n.size)),
				links: pairs,
				coords,
				width: boxW,
				height: boxH,
				seed
			},
			(rep) => {
				// a reply for a structure that has since changed is still shown (it is the newest
				// picture there is), and replaced when its successor arrives
				const n = rep.x.length;
				let mx = 0;
				let my = 0;
				for (let i = 0; i < n; i++) {
					mx += rep.x[i] / n;
					my += rep.y[i] / n;
				}
				const dn = new Float64Array(n);
				let dmax = 1e-9;
				for (let i = 0; i < n; i++) {
					dn[i] = Math.hypot(rep.x[i] - mx, rep.y[i] - my);
					dmax = Math.max(dmax, dn[i]);
				}
				for (let i = 0; i < n; i++) dn[i] /= dmax;
				lay = {
					key,
					ids: ns.map((nd) => nd.id),
					at,
					x: rep.x,
					y: rep.y,
					r: rep.r,
					links: kept,
					dn
				};
				waiting = key !== structure;
				startEntrance();
			}
		);
	}

	// ---- animation: the entrance of a new layout, and fading of hidden nodes ----------------
	const reduce =
		typeof window !== 'undefined' &&
		window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
	let appear = 1; // 0 → 1 as a new layout grows in
	let t0 = 0;
	let raf = 0;
	let alpha = new Float64Array(0); // per-node opacity (hidden nodes fade)
	const DURATION = 620;

	function startEntrance() {
		const n = lay?.ids.length ?? 0;
		const a = new Float64Array(n);
		for (let i = 0; i < n; i++) a[i] = hidden?.has(lay!.ids[i]) ? 0 : 1;
		alpha = a;
		appear = reduce ? 1 : 0;
		t0 = performance.now();
		kick();
	}
	function kick() {
		if (!raf) raf = requestAnimationFrame(frame);
	}
	const ease = (t: number) => 1 - Math.pow(1 - t, 3);
	function frame(now: number) {
		raf = 0;
		let busy = false;
		if (appear < 1) {
			appear = Math.min(1, (now - t0) / DURATION);
			busy = appear < 1;
		}
		if (lay) {
			for (let i = 0; i < alpha.length; i++) {
				const target = hidden?.has(lay.ids[i]) ? 0 : 1;
				const d = target - alpha[i];
				if (Math.abs(d) > 0.01) {
					alpha[i] += reduce ? d : d * 0.22;
					busy = true;
				} else alpha[i] = target;
			}
		}
		draw();
		if (busy) kick();
	}

	// ---- drawing ----------------------------------------------------------------------------
	let hover = $state<number | null>(null); // index into lay
	const neighbours = $derived.by(() => {
		if (selected == null) return null;
		const s = new Set<number>([selected]);
		for (const l of links) {
			if (l.source === selected) s.add(l.target);
			if (l.target === selected) s.add(l.source);
		}
		return s;
	});
	const valueOf = $derived(new Map(nodes.map((n) => [n.id, n.value])));

	function draw() {
		if (!canvas || !lay || !cw) return;
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		const pal = theme.palette;
		const k = cw / boxW;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, cssH);
		const L = lay;
		const A = ease(appear);
		const nb = neighbours;
		const nodeIn = (i: number) => {
			if (appear >= 1) return 1;
			return ease(Math.min(1, Math.max(0, (appear * 1.5 - L.dn[i] * 0.5) / 1)));
		};

		// edges: one path per strength class, faint; the selected ball's edges stronger
		const edge = pal['graph-edge'] || 'rgba(216,178,110,0.2)';
		const strong = pal['line-strong'] || 'rgba(216,178,110,0.5)';
		ctx.lineCap = 'round';
		for (const pass of [0, 1]) {
			ctx.beginPath();
			for (const [a, b] of L.links) {
				const on = nb ? nb.has(L.ids[a]) && nb.has(L.ids[b]) : false;
				if ((pass === 1) !== on) continue;
				const al = Math.min(alpha[a] ?? 1, alpha[b] ?? 1);
				if (al < 0.05) continue;
				ctx.moveTo(L.x[a] * k, L.y[a] * k);
				ctx.lineTo(L.x[b] * k, L.y[b] * k);
			}
			ctx.strokeStyle = pass === 1 ? strong : edge;
			ctx.lineWidth = pass === 1 ? 1.4 : Math.max(0.5, Math.min(1, 0.4 + k * 0.6));
			ctx.globalAlpha = A * (nb && pass === 0 ? 0.35 : 1);
			ctx.stroke();
		}

		// nodes
		const ring = pal['bg-0'] || '#04060c';
		const n = L.ids.length;
		for (let i = 0; i < n; i++) {
			const al = alpha[i] ?? 1;
			if (al < 0.02) continue;
			const g = nodeIn(i);
			if (g <= 0) continue;
			const id = L.ids[i];
			const faded = nb && !nb.has(id);
			ctx.globalAlpha = al * (faded ? 0.22 : 0.96) * Math.min(1, g * 1.4);
			ctx.beginPath();
			ctx.arc(L.x[i] * k, L.y[i] * k, Math.max(0.8, L.r[i] * k * g), 0, 2 * Math.PI);
			ctx.fillStyle = colour(valueOf.get(id) ?? 0);
			ctx.fill();
			ctx.lineWidth = 0.6;
			ctx.strokeStyle = ring;
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
		// selection and hover rings
		const ringAt = (i: number, color: string, w: number) => {
			ctx.beginPath();
			ctx.arc(L.x[i] * k, L.y[i] * k, L.r[i] * k + 2.5, 0, 2 * Math.PI);
			ctx.lineWidth = w;
			ctx.strokeStyle = color;
			ctx.stroke();
		};
		if (selected != null && L.at.has(selected)) ringAt(L.at.get(selected)!, pal['ink-bright'], 1.8);
		if (hover != null && hover < n) ringAt(hover, pal['gold'] || '#d8b26e', 1.4);
	}

	$effect(() => {
		// redraw when anything drawn changes
		void [cw, cssH, dpr, theme.palette, colour, valueOf, selected, hover, lay];
		untrack(draw);
	});
	$effect(() => {
		void hidden;
		untrack(kick);
	});

	onMount(() => {
		dpr = Math.min(window.devicePixelRatio || 1, 2.5);
		mounted = true;
		return () => cancelAnimationFrame(raf);
	});

	// ---- pointer: hover and pick --------------------------------------------------------------
	function nodeAt(e: PointerEvent): number | null {
		if (!lay) return null;
		const rect = canvas.getBoundingClientRect();
		const k = cw / boxW;
		const px = (e.clientX - rect.left) / k;
		const py = (e.clientY - rect.top) / k;
		let best: number | null = null;
		let bd = Infinity;
		const slack = (e.pointerType === 'touch' ? 10 : 4) / k;
		for (let i = 0; i < lay.ids.length; i++) {
			if ((alpha[i] ?? 1) < 0.5) continue;
			const d = Math.hypot(lay.x[i] - px, lay.y[i] - py) - lay.r[i];
			if (d < slack && d < bd) {
				bd = d;
				best = i;
			}
		}
		return best;
	}
	let downAt: [number, number] | null = null;
	const fmt = (v: number) =>
		v === 0 ? '0%' : v < 0.001 ? v.toExponential(1) : `${(100 * v).toFixed(1)}%`;
</script>

<div class="fg" bind:this={wrap}>
	<div
		class="stage"
		role="figure"
		aria-label="Ball Mapper graph: {nodes.length} balls, {links.length} edges"
		bind:clientWidth={cw}
		style:height={cssH ? `${cssH}px` : null}
	>
		<canvas
			bind:this={canvas}
			width={Math.round(cw * dpr)}
			height={Math.round(cssH * dpr)}
			style:width="{cw}px"
			style:height="{cssH}px"
			style:cursor={hover != null && onselect ? 'pointer' : 'default'}
			onpointermove={(e) => (hover = nodeAt(e))}
			onpointerleave={() => (hover = null)}
			onpointerdown={(e) => (downAt = [e.clientX, e.clientY])}
			onpointerup={(e) => {
				if (!onselect || !downAt) return;
				if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
				const i = nodeAt(e);
				const id = i == null ? null : lay!.ids[i];
				onselect(id === selected ? null : id);
				downAt = null;
			}}
		></canvas>
		{#if waiting || pending}
			<span class="busy ui" aria-live="polite"><i></i>Arranging the map</span>
		{/if}
		{#if hover != null && lay && lay.ids[hover] != null}
			{@const id = lay.ids[hover]}
			{@const nd = nodes.find((n) => n.id === id)}
			{#if nd}
				{@const k = cw / boxW}
				<div
					class="tip ui"
					class:left={lay.x[hover] * k > cw * 0.62}
					style:left="{lay.x[hover] * k}px"
					style:top="{lay.y[hover] * k}px"
				>
					{#if nd.label}<div class="t-head">{nd.label}</div>{/if}
					<div>{nd.size.toLocaleString()} observations</div>
					<div>{valueLabel}: <b>{fmt(valueOf.get(id) ?? 0)}</b></div>
				</div>
			{/if}
		{/if}
	</div>
	<div class="scale ui">
		<span>{valueLabel}</span>
		<span class="bar"></span>
		<span class="ticks">
			{#each [0, 0.25, 0.5, 0.75, 1] as f (f)}<span>{fmt(f * top)}</span>{/each}
		</span>
	</div>
</div>

<style>
	.fg {
		position: relative;
		width: 100%;
	}
	.stage {
		position: relative;
		width: 100%;
		min-height: 12rem;
	}
	canvas {
		display: block;
		touch-action: manipulation;
	}
	.busy {
		position: absolute;
		left: 0.4rem;
		top: 0.4rem;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.7rem;
		color: var(--ink-faint);
		background: var(--tooltip-bg);
		border: 1px solid var(--line-faint);
		border-radius: 999px;
		padding: 0.2rem 0.6rem 0.2rem 0.5rem;
		pointer-events: none;
		animation: busy-in 0.3s var(--ease) 0.15s both;
	}
	.busy i {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--gold);
		animation: pulse 1s var(--ease) infinite alternate;
	}
	@keyframes pulse {
		from {
			opacity: 0.25;
			transform: scale(0.7);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes busy-in {
		from {
			opacity: 0;
			transform: translateY(-3px);
		}
	}
	.tip {
		position: absolute;
		transform: translate(14px, -50%);
		background: var(--tooltip-bg);
		box-shadow: var(--shadow-soft);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 0.4rem 0.6rem;
		font-size: 0.74rem;
		line-height: 1.45;
		color: var(--ink);
		pointer-events: none;
		white-space: nowrap;
		z-index: 5;
	}
	.tip.left {
		transform: translate(calc(-100% - 14px), -50%);
	}
	.tip b {
		font-weight: 600;
		color: var(--ink-bright);
		font-variant-numeric: tabular-nums;
	}
	.t-head {
		color: var(--gold-bright);
		margin-bottom: 0.15rem;
	}
	.scale {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.25rem 0.8rem;
		align-items: center;
		font-size: 0.7rem;
		color: var(--ink-faint);
		max-width: 24rem;
		margin: 0.6rem auto 0;
	}
	.bar {
		height: 6px;
		border-radius: 3px;
		background: linear-gradient(90deg, var(--ramp-0), var(--ramp-1), var(--ramp-2), var(--ramp-3));
		box-shadow: inset 0 0 0 1px var(--line-faint);
	}
	.ticks {
		grid-column: 2;
		display: flex;
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}
</style>
