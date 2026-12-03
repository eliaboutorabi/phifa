<script lang="ts">
	/**
	 * Static force layout of a (Ball Mapper) graph. Nodes are sized by
	 * membership and coloured by a value in [0, vmax]; the layout is computed
	 * synchronously so it is deterministic and costs nothing once settled.
	 */
	import { untrack } from 'svelte';
	import {
		forceSimulation,
		forceLink,
		forceManyBody,
		forceCollide,
		forceX,
		forceY
	} from 'd3-force';
	import { scaleLinear, scaleSqrt } from 'd3-scale';
	import { theme } from '#lib/theme.svelte.js';

	interface GNode {
		id: number;
		size: number;
		value: number;
		label?: string;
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
		maxR = null
	}: Props = $props();

	type SimNode = GNode & { x: number; y: number; vx?: number; vy?: number; r: number };

	const top = $derived(vmax ?? Math.max(1e-9, ...nodes.map((n) => n.value)));
	// the colour ramp follows the theme (night: navy to rose; day: paper to rose)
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
			.range([1.5, maxR ?? Math.max(5, Math.min(22, 900 / Math.sqrt(nodes.length + 1)))])
	);

	// The layout depends only on the graph's structure (ids, sizes, links), so recolouring the
	// nodes (a new `value` for each) does not move them.
	const structure = $derived.by(() => {
		let h = 0;
		for (const l of links) h = (h * 31 + l.source * 7919 + l.target) % 2147483647;
		return `${nodes.map((n) => `${n.id}:${n.size}`).join('|')}#${links.length}:${h}`;
	});
	const valueOf = $derived(new Map(nodes.map((n) => [n.id, n.value])));
	const layout = $derived.by(() => {
		void structure;
		const ns = untrack(() => nodes);
		const rad = untrack(() => radius);
		const ls = untrack(() => links);
		// deterministic initial positions on a phyllotaxis spiral
		let s = seed;
		const jitter = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 4;
		const sim: SimNode[] = ns.map((n, i) => {
			const a = i * 2.399963;
			const rr = 6 * Math.sqrt(i + 0.5);
			return {
				...n,
				x: width / 2 + rr * Math.cos(a) + jitter(),
				y: height / 2 + rr * Math.sin(a) + jitter(),
				r: rad(n.size)
			};
		});
		const byId = new Map(sim.map((n) => [n.id, n]));
		const L = ls
			.filter((l) => byId.has(l.source) && byId.has(l.target))
			.map((l) => ({ source: byId.get(l.source)!, target: byId.get(l.target)!, w: l.w ?? 1 }));
		const simulation = forceSimulation<SimNode>(sim)
			.force(
				'link',
				forceLink<SimNode, { source: SimNode; target: SimNode; w: number }>(L)
					.distance((l) => l.source.r + l.target.r + 6)
					.strength(0.6)
			)
			.force('charge', forceManyBody<SimNode>().strength(-18).distanceMax(220))
			.force(
				'collide',
				forceCollide<SimNode>().radius((d) => d.r + 1.2)
			)
			.force('x', forceX(width / 2).strength(0.045))
			.force('y', forceY(height / 2).strength(0.06))
			.stop();
		const ticks = ns.length > 1000 ? 220 : 360;
		for (let i = 0; i < ticks; i++) simulation.tick();
		// fit to the viewport
		let x0 = Infinity,
			x1 = -Infinity,
			y0 = Infinity,
			y1 = -Infinity;
		for (const n of sim) {
			x0 = Math.min(x0, n.x - n.r);
			x1 = Math.max(x1, n.x + n.r);
			y0 = Math.min(y0, n.y - n.r);
			y1 = Math.max(y1, n.y + n.r);
		}
		const k = Math.min((width - 20) / (x1 - x0 || 1), (height - 20) / (y1 - y0 || 1), 1.6);
		const ox = (width - k * (x1 - x0)) / 2 - k * x0;
		const oy = (height - k * (y1 - y0)) / 2 - k * y0;
		for (const n of sim) {
			n.x = n.x * k + ox;
			n.y = n.y * k + oy;
			n.r = Math.max(1.2, n.r * Math.min(1, k * 1.1));
		}
		return { sim, L };
	});

	const neighbours = $derived.by(() => {
		if (selected == null) return null;
		const s = new Set<number>([selected]);
		for (const l of links) {
			if (l.source === selected) s.add(l.target);
			if (l.target === selected) s.add(l.source);
		}
		return s;
	});
	let hover = $state<SimNode | null>(null);
	const fmt = (v: number) => (v < 0.001 && v > 0 ? v.toExponential(1) : (100 * v).toFixed(1) + '%');
	const legendStops = $derived([0, 0.25, 0.5, 0.75, 1].map((f) => f * top));
</script>

<div class="fg">
	<svg viewBox="0 0 {width} {height}" width="100%" role="img" aria-label="Ball Mapper graph">
		<g>
			{#each layout.L as l, i (i)}
				<line
					x1={l.source.x}
					y1={l.source.y}
					x2={l.target.x}
					y2={l.target.y}
					stroke="var(--line)"
					stroke-width={Math.min(2.2, 0.5 + Math.log1p(l.w) * 0.25)}
					opacity={neighbours && !(neighbours.has(l.source.id) && neighbours.has(l.target.id))
						? 0.15
						: 1}
				/>
			{/each}
		</g>
		<g>
			{#each layout.sim as n (n.id)}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<circle
					cx={n.x}
					cy={n.y}
					r={n.r}
					fill={colour(valueOf.get(n.id) ?? 0)}
					stroke={selected === n.id ? 'var(--ink-bright)' : 'var(--bg-0)'}
					stroke-width={selected === n.id ? 2 : 0.6}
					opacity={neighbours && !neighbours.has(n.id) ? 0.25 : 0.95}
					role="button"
					tabindex="-1"
					style:cursor={onselect ? 'pointer' : 'default'}
					onmouseenter={() => (hover = n)}
					onmouseleave={() => (hover = null)}
					onclick={() => onselect?.(selected === n.id ? null : n.id)}
				/>
			{/each}
		</g>
	</svg>
	{#if hover}
		<div
			class="tip ui"
			style:left="{(hover.x / width) * 100}%"
			style:top="{(hover.y / height) * 100}%"
		>
			{#if hover.label}<div class="t-head">{hover.label}</div>{/if}
			<div>{hover.size.toLocaleString()} observations</div>
			<div>{valueLabel}: <b>{fmt(valueOf.get(hover.id) ?? 0)}</b></div>
		</div>
	{/if}
	<div class="scale ui">
		<span>{valueLabel}</span>
		<span class="bar"></span>
		<span class="ticks">
			{#each legendStops as v, i (i)}<span>{fmt(v)}</span>{/each}
		</span>
	</div>
</div>

<style>
	.bar {
		background: linear-gradient(90deg, var(--ramp-0), var(--ramp-1), var(--ramp-2), var(--ramp-3));
	}
	.fg {
		position: relative;
	}
	.tip {
		position: absolute;
		transform: translate(12px, -50%);
		background: var(--tooltip-bg);
		box-shadow: var(--shadow-soft);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 0.4rem 0.6rem;
		font-size: 0.75rem;
		color: var(--ink);
		pointer-events: none;
		white-space: nowrap;
		z-index: 5;
	}
	.t-head {
		color: var(--gold-bright);
		margin-bottom: 0.15rem;
	}
	.scale {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.2rem 0.7rem;
		align-items: center;
		font-size: 0.7rem;
		color: var(--ink-faint);
		max-width: 26rem;
		margin-top: 0.4rem;
	}
	.bar {
		height: 6px;
		border-radius: 3px;
	}
	.ticks {
		grid-column: 2;
		display: flex;
		justify-content: space-between;
	}
</style>
