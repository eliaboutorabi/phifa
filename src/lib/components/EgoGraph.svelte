<script lang="ts">
	/**
	 * A transaction's two-hop neighbourhood drawn as a graph, filtered by edge weight. Edges with
	 * weight at most `t` are drawn solid, the rest faint; edges that create an H1 class still
	 * alive at `t` are highlighted. Layout: d3-force, computed once per graph, in a box of
	 * width × height (squarer on a narrow screen). Dots and lines are divided by the display
	 * scale, so they keep their size in pixels when the box is shown smaller.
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

	interface Props {
		cls: number[];
		hop: number[];
		edges: [number, number, number, number][];
		t: number;
		alive?: [number, number][];
		width?: number;
		height?: number;
	}
	let { cls, hop, edges, t, alive = [], width = 560, height = 420 }: Props = $props();

	let cw = $state(0);
	const narrow = $derived(cw > 0 && cw < 560);
	const LH = $derived(narrow ? Math.round(width * 0.92) : height);
	const k = $derived(cw > 0 ? Math.min(1, cw / width) : 1);

	type SimNode = {
		id: number;
		x: number;
		y: number;
		vx?: number;
		vy?: number;
		fx?: number | null;
		fy?: number | null;
	};

	const layout = $derived.by(() => {
		const n = cls.length;
		const E = edges;
		const height = LH;
		return untrack(() => {
			const nodes: SimNode[] = Array.from({ length: n }, (_, i) => {
				const a = (i * 2.399963) % (2 * Math.PI);
				const r = 30 + hop[i] * 70;
				return { id: i, x: width / 2 + r * Math.cos(a), y: height / 2 + r * Math.sin(a) };
			});
			const links = E.map(([s, d, w]) => ({ source: s, target: d, w }));
			const sim = forceSimulation(nodes)
				.force(
					'link',
					forceLink<SimNode, { source: number; target: number; w: number }>(links)
						.id((d) => d.id)
						.distance(34)
						.strength(0.6)
				)
				.force('charge', forceManyBody().strength(n > 60 ? -38 : -70))
				.force('collide', forceCollide(7))
				.force('x', forceX(width / 2).strength(0.06))
				.force('y', forceY(height / 2).strength(0.08))
				.stop();
			nodes[0].fx = width / 2;
			nodes[0].fy = height / 2;
			for (let k = 0; k < 300; k++) sim.tick();
			// fit into the box
			const xs = nodes.map((d) => d.x);
			const ys = nodes.map((d) => d.y);
			const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
			const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
			const s = Math.min(
				(width - 40) / Math.max(1, x1 - x0),
				(height - 40) / Math.max(1, y1 - y0),
				2.6
			);
			return nodes.map((d) => ({
				x: width / 2 + (d.x - (x0 + x1) / 2) * s,
				y: height / 2 + (d.y - (y0 + y1) / 2) * s
			}));
		});
	});

	const aliveSet = $derived(new Set(alive.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`)));
	const fill = (c: number) =>
		c === 1 ? 'var(--rose)' : c === 0 ? 'var(--teal)' : 'var(--ink-ghost)';
</script>

<svg
	bind:clientWidth={cw}
	viewBox="0 0 {width} {LH}"
	width="100%"
	style:max-height="{LH}px"
	role="img"
	aria-label="Transaction neighbourhood"
>
	<defs>
		<marker
			id="ego-arrow"
			viewBox="0 0 6 6"
			refX="9"
			refY="3"
			markerWidth="5"
			markerHeight="5"
			orient="auto"
		>
			<path d="M0,0 L6,3 L0,6 z" fill="var(--ink-faint)" />
		</marker>
	</defs>
	{#each edges as [a, b, w, dir], ei (ei)}
		{@const on = w <= t}
		{@const hot = on && aliveSet.has(`${a}-${b}`)}
		{@const p = layout[a]}
		{@const q = layout[b]}
		{#if p && q}
			<line
				x1={dir === 2 ? q.x : p.x}
				y1={dir === 2 ? q.y : p.y}
				x2={dir === 2 ? p.x : q.x}
				y2={dir === 2 ? p.y : q.y}
				stroke={hot ? 'var(--gold-bright)' : on ? 'var(--ink-dim)' : 'var(--ink-ghost)'}
				stroke-width={(hot ? 2.4 : on ? 1.1 : 0.6) / k}
				stroke-dasharray={on ? null : `${2 / k} ${3 / k}`}
				opacity={on ? 0.95 : 0.45}
				marker-end={on && !hot ? 'url(#ego-arrow)' : null}
			/>
		{/if}
	{/each}
	{#each layout as p, i (i)}
		<circle
			cx={p.x}
			cy={p.y}
			r={(i === 0 ? 8 : hop[i] === 1 ? 5 : 3.6) / k}
			fill={fill(cls[i])}
			stroke={i === 0 ? 'var(--gold-bright)' : 'var(--bg-0)'}
			stroke-width={(i === 0 ? 2.5 : 0.8) / k}
		>
			<title>
				{i === 0 ? 'this transaction' : `${hop[i]} hop${hop[i] > 1 ? 's' : ''} away`} · {cls[i] ===
				1
					? 'illicit'
					: cls[i] === 0
						? 'licit'
						: 'unlabelled'}
			</title>
		</circle>
	{/each}
</svg>
