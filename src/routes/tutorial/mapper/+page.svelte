<script lang="ts">
	import { resolve } from '$app/paths';
	import M from '#lib/components/M.svelte';
	import ForceGraph from '#lib/components/ForceGraph.svelte';
	import BallMap2D from '#lib/components/tutorial/BallMap2D.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { ShuffleIcon } from '#lib/icons.js';
	import { ballMapper, moransI, rng } from '#lib/tda/index.js';
	import { ballRates, bernoulli, sigmoid } from '#lib/tutorial/sim.js';

	// ---- a cloud of 'firms' in two ranked ratios, with an outcome ----------------------------
	const n = 700;
	let seed = $state(3);
	let pocket = $state(false);
	const region = { cx: 0.28, cy: 0.72, r: 0.12 };
	const points = $derived.by(() => {
		const u = rng(seed);
		return Array.from({ length: n }, () => [u(), u()]);
	});
	const prob = $derived(
		points.map(([a, b]) =>
			sigmoid(
				-4.2 +
					2.6 * a +
					1.8 * b +
					(pocket && Math.hypot(a - region.cx, b - region.cy) < region.r ? 3 : 0)
			)
		)
	);
	const y = $derived(bernoulli(prob, seed * 31 + 1));
	const base = $derived(y.reduce((a, v) => a + v, 0) / n);

	let eps = $state(0.09);
	let epsGraph = $state(0.09);
	const g = $derived(ballMapper(points, eps));
	const rates = $derived(
		ballRates(
			g.nodes.map((nd) => nd.members),
			y
		)
	);
	const I = $derived(moransI(rates, g.links));
	const gg = $derived(ballMapper(points, epsGraph));
	const ggRates = $derived(
		ballRates(
			gg.nodes.map((nd) => nd.members),
			y
		)
	);
	const fgNodes = $derived(
		gg.nodes.map((nd) => ({ id: nd.id, size: nd.members.length, value: ggRates[nd.id] }))
	);
	const vmax = $derived(Math.max(0.3, Math.min(0.8, ...rates)));
	const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
</script>

<svelte:head>
	<title>Mapper and Ball Mapper · Tutorial · phifa</title>
</svelte:head>

<p>
	Persistence summarises a cloud by its holes. Mapper summarises it by a graph: a small network
	whose nodes are overlapping regions of the cloud and whose edges say which regions overlap.
	Coloured by an outcome, the graph is a map of where the outcome lives. Studies 2 and 3 draw such
	maps of misstatement and of corporate failure.
</p>

<h2>Mapper</h2>
<p>
	The original Mapper of Singh, Mémoli and Carlsson needs three choices: a <em>lens</em>, a function
	from the cloud to the line such as a model score or the first principal component; a
	<em>cover</em>
	of the line by overlapping intervals; and a
	<em>clustering</em> method. Each interval's pre-image is clustered, every cluster becomes a node, and
	two nodes are joined when their clusters share a point. The output depends on all three choices, which
	makes Mapper flexible and hard to test.
</p>

<h2>Ball Mapper</h2>
<p>
	Ball Mapper, introduced by Dłotko, removes the lens and the clustering and keeps one parameter, a
	radius.
</p>

<Thm label="Definition" name="Ball Mapper">
	<p>
		Given a cloud <M tex="X" /> and <M tex={String.raw`\varepsilon > 0`} />, visit the points in
		some order and make a point a
		<em>centre</em> if no earlier centre lies within <M tex={String.raw`\varepsilon`} /> of it. The centres
		form an <M tex={String.raw`\varepsilon`} />-net: every point is within <M
			tex={String.raw`\varepsilon`}
		/> of a centre. Each ball <M tex={String.raw`B(c_j, \varepsilon) \cap X`} /> is a node, and two nodes
		are joined when their balls share a point.
	</p>
</Thm>

<p>
	To map an outcome, colour each ball by the share of its points with the outcome, for example the
	share of firm-years later named in an SEC enforcement release. Below, 700 simulated firms sit in
	the space of two ranked ratios, and the chance of failure rises smoothly towards the top right.
	Turn on the pocket to add a small region of extra risk that no straight line describes.
</p>

<Figure n={1} wide>
	<div class="controls">
		<label class="control">
			Radius ε <span class="val">{eps.toFixed(3)}</span>
			<input
				type="range"
				min="0.04"
				max="0.25"
				step="0.005"
				bind:value={eps}
				onchange={() => (epsGraph = eps)}
			/>
		</label>
		<div class="btns">
			<button class="btn" aria-pressed={pocket} onclick={() => (pocket = !pocket)}>
				Pocket of extra risk
			</button>
			<button class="btn" onclick={() => (seed += 1)}>
				<Icon icon={ShuffleIcon} size={15} />New sample
			</button>
		</div>
	</div>
	<div class="demo">
		<div>
			<p class="pane-title">In the plane of the data</p>
			<BallMap2D {points} {y} graph={g} {rates} {eps} {vmax} region={pocket ? region : null} />
		</div>
		<div>
			<p class="pane-title">As an abstract graph</p>
			<ForceGraph
				nodes={fgNodes}
				links={gg.links}
				{vmax}
				valueLabel="failure rate"
				width={420}
				height={420}
				maxR={10}
			/>
		</div>
	</div>
	<div class="readouts">
		<div><span>firms · failures</span><b>{n} · {y.reduce((a, v) => a + v, 0)}</b></div>
		<div><span>base rate</span><b>{pct(base)}</b></div>
		<div><span>balls · edges</span><b class="teal">{g.nodes.length} · {g.links.length}</b></div>
		<div><span>highest ball rate</span><b class="rose">{pct(Math.max(...rates))}</b></div>
		<div><span>Moran's I</span><b class="gold">{I.toFixed(2)}</b></div>
	</div>
	{#snippet caption()}
		Left: firms (failed ones in rose), the Ball Mapper centres coloured by the failure rate of their
		ball, and edges between balls that share a firm; the faint discs are the balls themselves.
		Right: the same graph laid out by a force simulation, node area proportional to ball size, as
		the study pages draw it. The graph is redrawn when you release the slider. Moran's I is the
		subject of the next chapter.
	{/snippet}
</Figure>

<h2>Choosing the radius</h2>
<p>
	The radius trades detail against noise. With a small <M tex={String.raw`\varepsilon`} /> there are many
	small balls, and their rates jump around because each holds a handful of firms. With a large one there
	are a few big balls, and the map is a smooth blur. There is no correct value; the paper reports two
	or three radii for each map and checks that the conclusions do not change, nor with the order in which
	the greedy pass visits the points.
</p>

<h2>What the colours show</h2>
<p>
	Move the radius and the picture is always the same: low rates in one corner, high rates in the
	other, a smooth gradient in between, adjacent balls with similar colours. That pattern needs no
	pocket, no cluster and no topology. A smooth risk function, even a straight-line score, gives
	nearby balls similar rates, because nearby balls share firms and see similar risks. Turning the
	pocket on makes a difference you can see if you know where to look, but it is small next to the
	gradient.
</p>

<Callout kind="warn" title="A map is not yet a finding">
	<p>
		A coloured Ball Mapper graph shows <em>where</em> an outcome concentrates. Whether it shows anything
		that a linear model on the same coordinates would miss is a separate question with a separate test.
		That test is chapter 8, and it is the main point of the paper's methods note.
	</p>
</Callout>

<Callout kind="paper" title="In the paper">
	<p>
		Study 2 maps misstatement in seven ranked accounting signals (<a href={resolve('/fraud')}>
			accounting fraud
		</a>), and Study 3 maps failure in five Altman-style ranks (<a href={resolve('/bankruptcy')}>
			corporate failure
		</a>). Both maps are faithful pictures, and both are explained by a linear score.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>Can a point belong to more than one ball? Can it belong to none?</summary>
	<p>
		It can belong to several: balls overlap, which is what creates the edges. It cannot belong to
		none, because the centres form an ε-net and every point is within ε of some centre.
	</p>
</details>
<details class="check">
	<summary>
		Why do adjacent balls tend to have similar outcome rates even when the outcome is pure noise?
	</summary>
	<p>
		Adjacent balls share points, so their rates are computed partly from the same firms. Even random
		labels give neighbouring balls correlated rates; the test in chapter 8 accounts for this by
		keeping the graph fixed and permuting the labels.
	</p>
</details>
<details class="check">
	<summary>
		What happens to the number of balls when ε doubles, for points spread over a square?
	</summary>
	<p>
		It falls by roughly a factor of four, since each ball covers four times the area. (The greedy
		net is not optimal, so this is approximate.)
	</p>
</details>
