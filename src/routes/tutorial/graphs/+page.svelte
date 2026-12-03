<script lang="ts">
	import Slider from '#lib/components/Slider.svelte';
	import { resolve } from '$app/paths';
	import M from '#lib/components/M.svelte';
	import Barcode from '#lib/components/Barcode.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import { ripsDistances } from '#lib/tda/index.js';
	import { betti } from '#lib/tutorial/sim.js';
	import E from '../../../../results/elliptic.json';

	// ---- a small weighted graph ---------------------------------------------------------------
	const pos: [number, number][] = [
		[50, 150],
		[140, 70],
		[140, 230], // triangle
		[250, 70],
		[350, 70],
		[350, 230],
		[250, 230], // square with a late diagonal
		[460, 70],
		[560, 70],
		[560, 230],
		[460, 230], // square with no diagonal
		[175, 290],
		[620, 150] // leaves
	];
	const edges: [number, number, number][] = [
		[0, 1, 0.2],
		[0, 2, 0.3],
		[1, 2, 0.5],
		[1, 3, 0.25],
		[3, 4, 0.15],
		[4, 5, 0.35],
		[5, 6, 0.4],
		[6, 3, 0.45],
		[3, 5, 0.8],
		[4, 7, 0.3],
		[7, 8, 0.2],
		[8, 9, 0.55],
		[9, 10, 0.25],
		[10, 7, 0.6],
		[2, 11, 0.1],
		[8, 12, 0.7]
	];
	const n = pos.length;
	const D = (() => {
		const d = new Float64Array(n * n).fill(Infinity);
		for (let i = 0; i < n; i++) d[i * n + i] = 0;
		for (const [a, b, w] of edges) d[a * n + b] = d[b * n + a] = w;
		return d;
	})();
	const dgm = ripsDistances(D, n);
	let t = $state(0.5);
	const on = $derived(edges.filter((e) => e[2] <= t));
	const comps = $derived.by(() => {
		const p = Array.from({ length: n }, (_, i) => i);
		const f = (i: number): number => (p[i] === i ? i : (p[i] = f(p[i])));
		for (const [a, b] of on) p[f(a)] = f(b);
		return new Set(Array.from({ length: n }, (_, i) => f(i))).size;
	});
	const cycleRank = $derived(on.length - n + comps);
	const tris = $derived.by(() => {
		const has = (a: number, b: number) =>
			on.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
		const out: [number, number, number][] = [];
		for (let a = 0; a < n; a++)
			for (let b = a + 1; b < n; b++)
				for (let c = b + 1; c < n; c++)
					if (has(a, b) && has(a, c) && has(b, c)) out.push([a, b, c]);
		return out;
	});
	const b1 = $derived(betti(dgm.h1, t));
	const essential = $derived(
		dgm.h1.filter((p) => !Number.isFinite(p.death) && p.birth <= t).length
	);
	const alive = $derived(
		new Set(
			dgm.h1
				.filter((p) => p.birth <= t && p.death > t && p.edge)
				.map((p) => `${p.edge![0]}-${p.edge![1]}`)
		)
	);
	const key = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

	// ---- the transaction DAG -----------------------------------------------------------------
	// both diagrams keep their geometry when shown smaller; marks and text keep their size
	let gw = $state(0);
	const gk = $derived(gw > 0 ? Math.min(1, gw / 680) : 1);
	const gf = $derived(1 / Math.max(gk, 0.6));
	let dw = $state(0);
	const dk = $derived(dw > 0 ? Math.min(1, dw / 620) : 1);
	const df = $derived(1 / Math.max(dk, 0.55));
	const tx: { x: number; y: number; l: string }[] = [
		{ x: 50, y: 110, l: 'A' },
		{ x: 180, y: 50, l: 'B' },
		{ x: 180, y: 170, l: 'C' },
		{ x: 320, y: 110, l: 'D' },
		{ x: 440, y: 50, l: 'E' },
		{ x: 440, y: 170, l: 'F' },
		{ x: 560, y: 110, l: 'G' }
	];
	const flows: [number, number, boolean][] = [
		[0, 1, true],
		[0, 2, true],
		[1, 3, true],
		[2, 3, true],
		[3, 4, false],
		[3, 5, false],
		[5, 6, false],
		[4, 6, false]
	];
	const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
</script>

<svelte:head>
	<title>Graphs, cycles and flows · Tutorial · phifa</title>
</svelte:head>

<p>
	In Studies 1 to 3 the data are points and the edges are drawn by a distance threshold. Payment
	data come with their own edges: who paid whom. Here a cycle could mean something economic, and
	this is where the case for topology in finance is usually made most strongly. Study 4 tests it on
	a graph of Bitcoin transactions.
</p>

<h2>Filtering a weighted graph</h2>
<p>
	A graph with a weight on each edge can be filtered like a point cloud: at level <M tex="t" /> keep the
	edges of weight at most <M tex="t" />. To get loops that can be filled, add every triangle whose
	three edges are present, the <em>flag complex</em> of the graph. A Rips complex is exactly the
	flag complex of the graph of pairs within <M tex={String.raw`\varepsilon`} />, so everything in
	chapters 2 to 4 carries over, with one difference.
</p>

<Thm label="Essential classes" name="">
	<p>
		In a point cloud every pair of points is eventually joined, so every loop is eventually filled.
		In a graph, edges that do not exist never arrive. A loop of the graph that no triangle of the
		graph fills lives forever: an <em>essential</em> class, with death <M
			tex={String.raw`\infty`}
		/>.
	</p>
</Thm>

<Figure n={1} wide>
	<div bind:clientWidth={gw}>
		<svg
			viewBox="0 0 680 320"
			class="graph"
			role="img"
			aria-label="A weighted graph filtered at level t"
		>
			{#each tris as [a, b, c] (`${a}-${b}-${c}`)}
				<polygon
					points="{pos[a].join(',')} {pos[b].join(',')} {pos[c].join(',')}"
					fill="var(--teal-soft)"
				/>
			{/each}
			{#each edges as [a, b, w] (key(a, b))}
				{@const live = w <= t}
				{@const hot = live && alive.has(key(a, b))}
				<line
					x1={pos[a][0]}
					y1={pos[a][1]}
					x2={pos[b][0]}
					y2={pos[b][1]}
					stroke={hot ? 'var(--rose)' : live ? 'var(--ink-dim)' : 'var(--ink-ghost)'}
					stroke-width={(hot ? 2.6 : live ? 1.6 : 1) * gf}
					stroke-dasharray={live ? null : `${3 * gf} ${4 * gf}`}
				/>
				<text
					x={(pos[a][0] + pos[b][0]) / 2 + 4 / gk}
					y={(pos[a][1] + pos[b][1]) / 2 - 4 / gk}
					class="w"
					class:off={!live}
					style:font-size="{(gk < 1 ? 9 : 10) / gk}px"
				>
					{w}
				</text>
			{/each}
			{#each pos as [x, y], i (i)}
				<circle
					cx={x}
					cy={y}
					r={6.5 * gf}
					fill="var(--cloud-point)"
					stroke="var(--bg-0)"
					stroke-width={1.5 * gf}
				/>
			{/each}
		</svg>
	</div>
	<div class="demo">
		<div>
			<label class="control">
				Level t <span class="val">{t.toFixed(2)}</span>
				<Slider min={0} max={1} step={0.01} bind:value={t} />
			</label>
			<div class="readouts">
				<div><span>edges · components</span><b>{on.length} · {comps}</b></div>
				<div><span>graph cycle rank</span><b class="teal">{cycleRank}</b></div>
				<div><span>filled triangles</span><b class="gold">{tris.length}</b></div>
				<div><span>flag complex β₁</span><b class="rose">{b1}</b></div>
				<div><span>of which essential</span><b>{essential}</b></div>
			</div>
		</div>
		<div>
			<p class="pane-title">H₁ barcode of the flag complex</p>
			<Barcode h1={dgm.h1} eps={t} max={1} width={340} essential title="" />
		</div>
	</div>
	{#snippet caption()}
		A graph with edge weights (numbers) filtered at level t: solid edges have weight at most t;
		tinted triangles are filled. Rose edges close a loop that is alive at t. Left loop: a triangle,
		counted by the cycle rank but filled at once in the flag complex. Middle: a square born at 0.45
		and filled when its diagonal arrives at 0.8. Right: a square with no diagonal, an essential
		class (dashed bar, running off the end).
	{/snippet}
</Figure>

<p>
	The readouts are chapter 3 again: the graph’s cycle rank <M tex="|E| - |V| + c" /> counts every independent
	loop, the flag complex discards the ones triangles fill, and what remains splits into classes that die
	later and classes that never die. For each labelled transaction, Study 4 computes the cycle rank of
	its one- and two-hop neighbourhoods and the persistence of the flag complex of the two-hop neighbourhood,
	with edges weighted by how different the two transactions are in feature space.
</p>

<h2>Money flows forward in time</h2>
<p>
	A Bitcoin transaction can spend only outputs of earlier transactions. Every directed edge
	therefore points forward in time, and a directed cycle, money that returns to where it started, is
	impossible.
</p>

<Figure n={2}>
	<div bind:clientWidth={dw}>
		<svg
			viewBox="0 0 620 220"
			class="graph"
			role="img"
			aria-label="A directed acyclic transaction graph with a split-and-merge cycle"
		>
			<defs>
				<marker
					id="dag-arrow"
					viewBox="0 0 8 8"
					refX="15"
					refY="4"
					markerWidth="7"
					markerHeight="7"
					orient="auto"
				>
					<path d="M0,0 L8,4 L0,8 z" fill="var(--ink-dim)" />
				</marker>
				<marker
					id="dag-arrow-hot"
					viewBox="0 0 8 8"
					refX="15"
					refY="4"
					markerWidth="7"
					markerHeight="7"
					orient="auto"
				>
					<path d="M0,0 L8,4 L0,8 z" fill="var(--rose)" />
				</marker>
			</defs>
			<line x1="30" x2="590" y1="206" y2="206" stroke="var(--line)" />
			<text x="590" y="200" text-anchor="end" class="w" style:font-size="{10 / dk}px">time →</text>
			{#each flows as [a, b, hot], k (k)}
				<line
					x1={tx[a].x}
					y1={tx[a].y}
					x2={tx[b].x}
					y2={tx[b].y}
					stroke={hot ? 'var(--rose)' : 'var(--ink-dim)'}
					stroke-width={(hot ? 2.2 : 1.4) * df}
					marker-end={hot ? 'url(#dag-arrow-hot)' : 'url(#dag-arrow)'}
				/>
			{/each}
			{#each tx as v (v.l)}
				<circle
					cx={v.x}
					cy={v.y}
					r={11 * df}
					fill="var(--bg-1)"
					stroke="var(--ink-dim)"
					stroke-width={1.2 * df}
				/>
				<text
					x={v.x}
					y={v.y + 4 / dk}
					text-anchor="middle"
					class="node"
					style:font-size="{11 / dk}px"
				>
					{v.l}
				</text>
			{/each}
		</svg>
	</div>
	{#snippet caption()}
		Transactions ordered by time; arrows are payment flows. No path of arrows returns to its start.
		The rose cycle A–B–D–C–A exists only in the undirected graph: A’s outputs split between B and C
		and merge again in D. Every cycle of a transaction graph is of this split-and-merge kind.
	{/snippet}
</Figure>

<p>
	The Elliptic graph confirms it: {E.graph.nodes.toLocaleString('en-US')} transactions, {E.graph.edges.toLocaleString(
		'en-US'
	)} flows, and {E.graph.strong_components_larger_than_one} strongly connected components with more than
	one transaction. Every loop Study 4 counts is a split followed by a merge, the only kind of cycle a
	transaction graph like Bitcoin’s can have. Between bank accounts money can come back to where it started,
	and <a href={resolve('/laundering')}>Study 5</a> follows it round.
</p>

<Callout kind="paper" title="In the paper">
	<p>
		{pct(E.cycle_test.share_labelled_in_cycle)} of labelled transactions have a cycle in their two-hop
		neighbourhood. Illicit transactions are <em>less</em> often among them than their time step,
		degrees and neighbourhood size would predict ({E.cycle_test.ratio_obs_to_null.toFixed(2)}
		times the expected count), and the topological features add nothing to a model on the transaction’s
		own features. See
		<a href={resolve('/network')}>Study 4</a>.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		A connected graph has 8 vertices, 10 edges and 2 triangles, whose boundaries share no edge. What
		is β₁ of its flag complex?
	</summary>
	<p>
		The cycle rank is 10 − 8 + 1 = 3. Each triangle fills one independent loop, and since their
		boundaries are different loops, β₁ = 3 − 2 = 1.
	</p>
</details>
<details class="check">
	<summary>
		Why can a Rips complex of a point cloud never have an essential H₁ class, while a graph can?
	</summary>
	<p>
		In a cloud every pair of points is joined at a large enough scale, and once one point is joined
		to all others every loop is filled (the complex is a cone). In a graph, missing edges never
		arrive, so a loop with no triangles across it can never be filled.
	</p>
</details>
<details class="check">
	<summary>
		Could a transaction graph contain a directed cycle if transactions within the same block could
		spend each other’s outputs?
	</summary>
	<p>
		No: a transaction can spend an output only after the transaction that creates it, so spending
		follows a strict order and the graph stays acyclic. In the Elliptic data every edge joins two
		transactions of the same time step, and still none closes a directed cycle.
	</p>
</details>

<style>
	.graph {
		width: 100%;
		height: auto;
		display: block;
	}
	.w {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-faint);
	}
	.w.off {
		fill: var(--ink-ghost);
	}
	.node {
		font-family: var(--font-ui);
		font-size: 11px;
		font-weight: 600;
		fill: var(--ink-bright);
	}
</style>
