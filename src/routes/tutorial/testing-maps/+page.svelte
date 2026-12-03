<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import BallMap2D from '#lib/components/tutorial/BallMap2D.svelte';
	import Histogram from '#lib/components/tutorial/Histogram.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { ShuffleIcon } from '#lib/icons.js';
	import { ballMapper, moransI, rng } from '#lib/tda/index.js';
	import { logisticScores, scoreBins, shuffleWithin } from '#lib/stats.js';
	import { theme } from '#lib/theme.svelte.js';
	import { scaleLinear } from 'd3-scale';
	import {
		ballRates,
		bernoulli,
		sigmoid,
		shuffle,
		knn,
		caseShare,
		pUpper
	} from '#lib/tutorial/sim.js';

	const n = 800;
	const eps = 0.08;
	const PERMS = 99;
	const region = { cx: 0.3, cy: 0.7, r: 0.12 };
	const strengths = [0, 1.5, 3];
	let seed = $state(3);
	let sIdx = $state(0);
	let nBins = $state(20);
	const strength = $derived(strengths[sIdx]);

	const points = $derived.by(() => {
		const u = rng(seed);
		return Array.from({ length: n }, () => [u(), u()]);
	});
	const y = $derived(
		bernoulli(
			points.map(([a, b]) =>
				sigmoid(
					-3.2 +
						2.5 * a +
						1.5 * b +
						(Math.hypot(a - region.cx, b - region.cy) < region.r ? strength : 0)
				)
			),
			seed * 31 + 7
		)
	);
	const g = $derived(ballMapper(points, eps));
	const members = $derived(g.nodes.map((nd) => nd.members));
	const rates = $derived(ballRates(members, y));
	const nbrs = $derived(knn(points, 10));
	const score = $derived(logisticScores(points, y));
	const bins = $derived(scoreBins(score, nBins));
	const binOf = $derived.by(() => {
		const b = new Array(n).fill(0);
		bins.forEach((ix, k) => ix.forEach((i) => (b[i] = k)));
		return b;
	});
	const binRamp = $derived(
		scaleLinear<string>()
			.domain([0, (nBins - 1) / 3, (2 * (nBins - 1)) / 3, nBins - 1])
			.range(
				theme.palette['ramp-0']
					? [
							theme.palette['ramp-0'],
							theme.palette['ramp-1'],
							theme.palette['ramp-2'],
							theme.palette['ramp-3']
						]
					: ['#24304f', '#5fd6cf', '#f4d79c', '#f28db6']
			)
	);
	const binColours = $derived(binOf.map((k) => binRamp(k)));

	// ---- the four null distributions, computed a few permutations at a time --------------------
	type Res = {
		I: number;
		cs: number;
		permI: number[];
		binI: number[];
		permC: number[];
		binC: number[];
	};
	let res = $state<Res>({ I: 0, cs: 0, permI: [], binI: [], permC: [], binC: [] });
	let job = 0;
	const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
	async function run(
		yy: number[],
		mm: number[][],
		links: typeof g.links,
		nb: number[][],
		bb: number[][]
	) {
		const my = ++job;
		const out: Res = {
			I: moransI(ballRates(mm, yy), links),
			cs: caseShare(nb, yy),
			permI: [],
			binI: [],
			permC: [],
			binC: []
		};
		for (let s = 0; s < PERMS; s++) {
			const yp = shuffle(yy, s + 1);
			const yb = shuffleWithin(yy, bb, s + 1);
			out.permI.push(moransI(ballRates(mm, yp), links));
			out.binI.push(moransI(ballRates(mm, yb), links));
			out.permC.push(caseShare(nb, yp));
			out.binC.push(caseShare(nb, yb));
			if (s % 12 === 11 || s === PERMS - 1) {
				if (my !== job) return;
				res = {
					...out,
					permI: [...out.permI],
					binI: [...out.binI],
					permC: [...out.permC],
					binC: [...out.binC]
				};
				await frame();
			}
		}
	}
	$effect(() => {
		run(y, members, g.links, nbrs, bins);
	});
	onDestroy(() => job++);
	const done = $derived(res.permI.length === PERMS);
	const pv = (obs: number, nulls: number[]) =>
		nulls.length === PERMS ? pUpper(obs, nulls).toFixed(2) : '…';
	const iDom = $derived([
		Math.min(res.I, ...res.permI, ...res.binI),
		Math.max(res.I, ...res.permI, ...res.binI)
	] as [number, number]);
	const cDom = $derived([
		Math.min(res.cs, ...res.permC, ...res.binC),
		Math.max(res.cs, ...res.permC, ...res.binC)
	] as [number, number]);
	const padDom = (d: [number, number]): [number, number] => {
		const w = d[1] - d[0] || 0.01;
		return [d[0] - 0.06 * w, d[1] + 0.06 * w];
	};
</script>

<svelte:head>
	<title>Testing a map · Tutorial · phifa</title>
</svelte:head>

<p>
	Chapter 7 drew maps in which the outcome rate varies smoothly across the graph. This chapter asks
	what such a map proves. It turns "the colours cluster" into a number, tests the number against two
	different nulls, and shows why only the second one asks a question topology could answer.
</p>

<h2>Moran's I on a graph</h2>
<p>
	Spatial statisticians measure whether neighbours resemble each other with Moran's <M tex="I" />.
	On a Ball Mapper graph with ball rates <M tex="v_j" />, deviations <M
		tex={String.raw`z_j = v_j - \bar v`}
	/>, <M tex="N" /> balls and edge set <M tex="E" />,
</p>
<M
	display
	tex={String.raw`I = \frac{N}{2|E|}\cdot\frac{2\sum_{\{j,k\} \in E} z_j z_k}{\sum_j z_j^2}.`}
/>
<p>
	It is a correlation between the rates at the two ends of an edge: near zero when rates are
	unrelated across edges, positive when adjacent balls have similar rates.
</p>

<h2>Two nulls</h2>
<p>
	To test <M tex="I" /> we keep the graph fixed, shuffle the outcome labels over the firms, recompute
	the ball rates and <M tex="I" />, and repeat. What the shuffle is allowed to mix decides what the
	test asks.
</p>
<ul>
	<li>
		<strong>Label permutation</strong> shuffles labels over all firms (within fiscal year, for a
		panel). It asks whether the outcome is related to position in the cloud <em>at all</em>.
	</li>
	<li>
		<strong>The linear-score null</strong> fits a logistic regression of the outcome on the same coordinates,
		splits the firms into equal-count bins of the fitted score, and shuffles labels only within each bin.
		It keeps everything a linear score knows and destroys everything else.
	</li>
</ul>

<Thm label="What the linear-score null tests" name="methods note">
	<p>
		Within a bin all firms have nearly the same score <M tex={String.raw`w^\top x`} />. Shuffling
		there holds the outcome rate fixed at each level of that single index, whatever the link between
		index and risk. A rejection therefore means the outcome depends on position in the map beyond
		the index: a pocket, a ring, a cluster, anything a straight line cannot express.
	</p>
</Thm>

<Figure n={1} wide>
	<div class="controls">
		<label class="control">
			Extra risk in the pocket <span class="val">
				{strength === 0 ? 'none' : `+${strength} on the log-odds`}
			</span>
			<input type="range" min="0" max="2" step="1" bind:value={sIdx} />
		</label>
		<label class="control">
			Score bins <span class="val">{nBins}</span>
			<select bind:value={nBins}>
				{#each [5, 10, 20, 40] as k (k)}<option value={k}>{k}</option>{/each}
			</select>
		</label>
		<button class="btn" onclick={() => (seed += 1)}>
			<Icon icon={ShuffleIcon} size={15} />New sample
		</button>
	</div>
	<div class="demo">
		<div>
			<p class="pane-title">The map (ε = {eps})</p>
			<BallMap2D
				{points}
				{y}
				graph={g}
				{rates}
				{eps}
				vmax={0.6}
				region={strength ? region : null}
				showBalls={false}
			/>
		</div>
		<div>
			<p class="pane-title">Bins of the linear score</p>
			<PointCloud
				{points}
				eps={0}
				showBalls={false}
				showSimplices={false}
				colors={binColours}
				width={420}
				height={420}
				domain={[0, 1, 0, 1]}
				label="Firms coloured by score bin"
			/>
		</div>
	</div>
	<div class="demo hists">
		<div>
			<p class="pane-title">Moran's I · labels shuffled</p>
			<Histogram
				values={res.permI}
				observed={res.I}
				domain={padDom(iDom)}
				color="var(--ink-faint)"
				height={130}
			/>
			<p class="pv ui">p = <b>{pv(res.I, res.permI)}</b></p>
		</div>
		<div>
			<p class="pane-title">Moran's I · within score bins</p>
			<Histogram
				values={res.binI}
				observed={res.I}
				domain={padDom(iDom)}
				color="var(--gold)"
				height={130}
			/>
			<p class="pv ui">p = <b>{pv(res.I, res.binI)}</b></p>
		</div>
		<div>
			<p class="pane-title">Case share · labels shuffled</p>
			<Histogram
				values={res.permC}
				observed={res.cs}
				domain={padDom(cDom)}
				color="var(--ink-faint)"
				height={130}
			/>
			<p class="pv ui">p = <b>{pv(res.cs, res.permC)}</b></p>
		</div>
		<div>
			<p class="pane-title">Case share · within score bins</p>
			<Histogram
				values={res.binC}
				observed={res.cs}
				domain={padDom(cDom)}
				color="var(--gold)"
				height={130}
			/>
			<p class="pv ui">p = <b>{pv(res.cs, res.binC)}</b></p>
		</div>
	</div>
	{#snippet caption()}
		{n} simulated firms whose risk rises linearly towards the top right, plus an optional pocket of extra
		risk (dashed circle). Top right: the firms coloured by their bin of the fitted logistic score, from
		the lowest bin (dark) to the highest (rose); the colour changes along straight lines because the score
		is linear. Bottom: {PERMS} shuffles under each null for two statistics, Moran's I on the Ball Mapper
		graph and the share of failures among the 10 nearest neighbours of failures; rose is the observed
		value, p is one-sided.
		{done ? '' : 'Computing…'}
	{/snippet}
</Figure>

<p>Three things to try:</p>
<ol>
	<li>
		With no pocket, label permutation rejects for both statistics, usually at p = 0.01, the smallest
		value possible with 99 shuffles. The score null does not reject. The map is "spatially
		structured", and all of that structure is the linear gradient.
	</li>
	<li>
		Add the strongest pocket. Moran's I barely moves and the score null still does not reject it:
		averaging over balls and edges dilutes a small region. The nearest-neighbour case share almost
		always rejects. Draw a few new samples to see how often.
	</li>
	<li>
		Change the number of bins. Coarse bins leave part of the gradient inside each bin, so the null
		no longer keeps everything the score knows, and the case share now and then rejects even without
		a pocket. Fine bins avoid that, with fewer firms to shuffle in each bin.
	</li>
</ol>

<Callout kind="key" title="What to take away">
	<p>
		Label permutations reject almost always for any outcome that a useful score predicts, so a
		significant Moran's I is evidence of a gradient, not of shape. The question that matters for
		topology is answered by the linear-score null, and for that question the statistic matters too:
		Moran's I keeps its size but has little power, and the nearest-neighbour share is a better
		choice.
	</p>
</Callout>

<Callout kind="paper" title="In the paper">
	<p>
		On the real maps of Studies 2 and 3, label permutations reject strongly and the linear-score
		null does not reject, for Moran's I or for the nearest-neighbour share, with in-sample or
		cross-fitted bins, coarse or fine, or a parametric bootstrap without bins. The methods note
		studies the size and power of these tests by simulation. See <a href={resolve('/bankruptcy')}>
			corporate failure
		</a>
		and <a href={resolve('/paper')}>the paper</a>.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>With 99 shuffles, what is the smallest one-sided p-value you can report?</summary>
	<p>(1 + 0) / (1 + 99) = 0.01, when no shuffle reaches the observed value.</p>
</details>
<details class="check">
	<summary>
		The score is fitted to the same labels it then shuffles. Why could that matter, and how does the
		paper check it?
	</summary>
	<p>
		A score fitted in sample can absorb a little of the structure it should be testing, which makes
		the null too close to the data and the test conservative. The paper repeats every test with
		cross-fitted scores (each firm scored by a model fitted on other firms) and with a parametric
		bootstrap that draws labels from the fitted probabilities.
	</p>
</details>
<details class="check">
	<summary>Moran's I is 0.5 and label permutations give p = 0.001. What can you conclude?</summary>
	<p>
		That the outcome is related to where a firm sits in the ratio space. Not that the map shows
		anything a logistic regression on the same ratios would miss: for that you need the score null.
	</p>
</details>

<style>
	.controls select {
		width: auto;
		justify-self: start;
	}
	.demo.hists {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1rem;
		border-top: 1px solid var(--line-faint);
		padding-top: 0.8rem;
	}
	.pv {
		margin: 0.2rem 0 0;
		font-size: 0.78rem;
		color: var(--ink-dim);
		text-align: center;
	}
	.pv b {
		color: var(--ink-bright);
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 860px) {
		.controls select {
			width: auto;
			justify-self: start;
		}
		.demo.hists {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
