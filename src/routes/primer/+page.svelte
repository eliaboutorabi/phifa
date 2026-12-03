<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { PlaygroundIcon, TutorialIcon } from '#lib/icons.js';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import PersistenceDiagram from '#lib/components/PersistenceDiagram.svelte';
	import Barcode from '#lib/components/Barcode.svelte';
	import LandscapePlot from '#lib/components/LandscapePlot.svelte';
	import M from '#lib/components/M.svelte';
	import { rips, landscapeNorm, persistenceEntropy, type Pair } from '#lib/tda/index.js';
	import { presets, circle, noise } from '#lib/clouds.js';
	import { resolve } from '$app/paths';

	let preset = $state('Noisy circle');
	let points = $state<number[][]>(presets['Noisy circle']());
	let eps = $state(0.55);
	let selected = $state<Pair | null>(null);

	const dgm = $derived(rips(points, Infinity, 1));
	const maxDeath = $derived(
		Math.max(
			0.1,
			...dgm.h0.filter((p) => Number.isFinite(p.death)).map((p) => p.death),
			...dgm.h1.map((p) => p.death)
		) * 1.08
	);
	const h1Alive = $derived(dgm.h1.filter((p) => p.birth <= eps && p.death > eps).length);
	const h0Alive = $derived(
		1 + dgm.h0.filter((p) => Number.isFinite(p.death) && p.death > eps).length
	);
	const L1 = $derived(landscapeNorm(dgm.h1, 1));

	function load(name: string) {
		preset = name;
		points = presets[name]();
		selected = null;
	}

	// ---- scaling demo: the same cloud at scale c ---------------------------
	let c = $state(1);
	const base = circle(20, 1, 0.08, 21);
	const baseL1 = landscapeNorm(rips(base).h1, 1);
	const scaled = $derived(base.map(([x, y]) => [c * x, c * y]));
	const scaledL1 = $derived(landscapeNorm(rips(scaled).h1, 1));
	const curve = Array.from({ length: 41 }, (_, i) => 0.25 + (i / 40) * 1.75);

	// ---- noise-only clouds still have H1 ------------------------------------
	const nulls = Array.from({ length: 6 }, (_, i) => {
		const X = noise(50, 100 + i);
		const d = rips(X).h1;
		return { X, n: d.length, L1: landscapeNorm(d, 1) };
	});
</script>

<svelte:head>
	<title>Playground · phifa</title>
	<meta
		name="description"
		content="An interactive primer on persistent homology: Vietoris–Rips complexes, barcodes, persistence diagrams and landscapes, computed live in the browser."
	/>
</svelte:head>

<section class="plate head">
	<p class="eyebrow"><Icon icon={PlaygroundIcon} size={15} />Playground</p>
	<h1>From points to persistence</h1>
	<p class="lede">
		Persistent homology watches a point cloud while a scale parameter ε grows, and records when
		connected components merge and when loops open and fill in. Everything on this page is computed
		live by the TypeScript engine of this site. Drag points, pick a preset and move ε.
	</p>
	<p class="ui tut-link">
		<a class="btn" href={resolve('/tutorial')}>
			<Icon icon={TutorialIcon} size={15} />New to this? The tutorial explains every step
		</a>
	</p>
</section>

<section class="wide lab panel">
	<div class="lab-left">
		<div class="presets">
			{#each Object.keys(presets) as name (name)}
				<button class="btn" aria-pressed={preset === name} onclick={() => load(name)}>
					{name}
				</button>
			{/each}
		</div>
		<PointCloud
			{points}
			{eps}
			editable
			highlight={selected?.edge ?? null}
			onchange={(p) => {
				points = p;
				selected = null;
				preset = '';
			}}
			label="Editable point cloud with its Vietoris–Rips complex"
		/>
		<label class="control">
			<span>
				scale ε = {eps.toFixed(2)} · balls of radius ε/2 · {h0Alive} component{h0Alive === 1
					? ''
					: 's'} · {h1Alive} loop{h1Alive === 1 ? '' : 's'}
			</span>
			<input type="range" min="0" max={maxDeath} step="0.005" bind:value={eps} />
		</label>
		<p class="figure-caption">
			Drag a point to move it; shift-click empty space to add one. An edge joins two points within ε
			of each other and a triangle fills in when all three edges are present (the Vietoris–Rips
			complex). Click a rose point in the diagram to see the edge that creates that loop.
		</p>
	</div>
	<div class="lab-right">
		<div>
			<p class="eyebrow small">Barcode</p>
			<Barcode h0={dgm.h0} h1={dgm.h1} {eps} max={maxDeath} width={420} />
		</div>
		<div class="row2">
			<div>
				<p class="eyebrow small">Persistence diagram</p>
				<PersistenceDiagram
					h0={dgm.h0}
					h1={dgm.h1}
					{eps}
					max={maxDeath}
					size={260}
					{selected}
					onselect={(p) => (selected = p)}
				/>
			</div>
			<div class="stats">
				<div><span class="stat">{dgm.h1.length}</span><span class="stat-label">H₁ pairs</span></div>
				<div>
					<span class="stat">{L1.toPrecision(3)}</span><span class="stat-label">
						landscape <span class="nocaps">‖λ‖₁</span>
					</span>
				</div>
				<div>
					<span class="stat">{persistenceEntropy(dgm.h1).toFixed(2)}</span><span class="stat-label">
						H₁ entropy
					</span>
				</div>
				<div class="ui faint tiny">
					{dgm.stats.edges} edges · computed in {dgm.stats.ms.toFixed(1)} ms
				</div>
			</div>
		</div>
		<div>
			<p class="eyebrow small">Persistence landscape (H₁)</p>
			<LandscapePlot pairs={dgm.h1} max={maxDeath} />
		</div>
	</div>
</section>

<section class="prose">
	<h2>Reading the pictures</h2>
	<p>
		Every bar in the <em>barcode</em> is a topological feature: teal bars are connected components
		(H₀), rose bars are loops (H₁). A bar starts at the scale where the feature appears (its birth)
		and ends where it disappears (its death). Plotting each bar as the point (birth, death) gives
		the
		<em>persistence diagram</em>; points far above the diagonal are features that survive across a
		wide range of scales, points near it are small, short-lived features that sampling noise always
		produces.
	</p>
	<p>
		Diagrams are awkward inputs for statistics, so they are usually turned into vectors or
		functions. The
		<em>persistence landscape</em> of Bubenik stacks the "tent" functions of the pairs and keeps the
		k-th largest value at every scale. Its L<sup>p</sup> norm is the summary used most often in the finance
		literature, following Gidea and Katz. For a single tent the integral is easy to do by hand, and summing
		over pairs gives a closed form that this site and the paper both use:
	</p>
	<M
		display
		tex={String.raw`\|\lambda\|_p^p=\sum_i \frac{2\,h_i^{\,p+1}}{p+1},\qquad h_i=\tfrac{d_i-b_i}{2},\qquad\text{so}\quad \|\lambda\|_1=\tfrac14\sum_i (d_i-b_i)^2 .`}
	/>
	<p>
		The landscape norm is therefore a weighted sum of squared bar lengths. That has a consequence
		that turns out to matter a great deal for finance.
	</p>

	<h2>Scale is not shape</h2>
	<p>
		Multiply every coordinate by c and every birth and death time is multiplied by c, so the L<sup>
			1
		</sup>
		norm is multiplied by c². A cloud of daily returns becomes larger in a turbulent market simply because
		returns are larger, and its landscape norm rises with the square of volatility, whatever happens to
		its shape.
	</p>
</section>

<section class="plate panel scale-demo">
	<div>
		<PointCloud
			points={scaled}
			eps={0.6}
			domain={[-2.4, 2.4, -2.4, 2.4]}
			width={300}
			height={300}
			showBalls={false}
			label="The same loop at scale c"
		/>
		<label class="control">
			<span>scale c = {c.toFixed(2)}</span>
			<input type="range" min="0.25" max="2" step="0.01" bind:value={c} />
		</label>
	</div>
	<div>
		<svg viewBox="0 0 360 240" width="100%" role="img" aria-label="Landscape norm against scale">
			{#each [0.5, 1, 1.5, 2] as v (v)}
				<line
					x1={40 + ((v - 0.25) / 1.75) * 300}
					x2={40 + ((v - 0.25) / 1.75) * 300}
					y1="16"
					y2="206"
					stroke="var(--line-faint)"
				/>
				<text x={40 + ((v - 0.25) / 1.75) * 300} y="222" class="tk" text-anchor="middle">{v}</text>
			{/each}
			<path
				d={curve
					.map(
						(x, i) =>
							`${i ? 'L' : 'M'}${40 + ((x - 0.25) / 1.75) * 300},${206 - ((x * x * baseL1) / (4 * baseL1)) * 190}`
					)
					.join('')}
				fill="none"
				stroke="var(--gold)"
				stroke-dasharray="3 3"
			/>
			<circle
				cx={40 + ((c - 0.25) / 1.75) * 300}
				cy={206 - (scaledL1 / (4 * baseL1)) * 190}
				r="5"
				fill="var(--rose)"
			/>
			<text x="40" y="236" class="tk">scale c</text>
			<text x="44" y="28" class="tk">
				‖λ‖₁ = {scaledL1.toPrecision(3)} (c² × {baseL1.toPrecision(3)})
			</text>
		</svg>
		<p class="figure-caption">
			The rose dot is the H₁ landscape norm computed from scratch at each scale; the dashed curve is
			c² times its value at c = 1. They coincide exactly.
		</p>
	</div>
</section>

<section class="prose">
	<h2>Noise has loops too</h2>
	<p>
		The second fact the reader should keep in mind is that pure noise produces H₁ pairs. Below are
		six samples of 50 independent Gaussian points; every one has a handful of short loops and a
		positive landscape norm. A test that compares a market's topology with "no topology" will always
		find something. The right comparison is with a <em>null model</em>: a cloud with the same scale
		and correlation but no further structure. The <a href={resolve('/markets')}>markets study</a> builds
		exactly that comparison.
	</p>
</section>

<section class="wide nulls">
	{#each nulls as s, i (i)}
		<figure class="panel">
			<PointCloud
				points={s.X}
				eps={0.45}
				width={200}
				height={200}
				showBalls={false}
				label="Gaussian noise sample"
			/>
			<figcaption class="ui faint">{s.n} H₁ pairs · ‖λ‖₁ = {s.L1.toPrecision(2)}</figcaption>
		</figure>
	{/each}
</section>

<section class="prose">
	<h2>Ball Mapper, briefly</h2>
	<p>
		The accounting studies on this site use a different tool. Ball Mapper, due to Dłotko, covers a
		cloud with balls of radius ε centred on a greedy ε-net of the data, and joins two balls when
		they share a point. The result is a graph that summarises the shape of a high-dimensional cloud;
		colouring each node by an outcome (the share of firms later found to have misstated earnings, or
		that later failed) shows where in the space of financial ratios that outcome concentrates. See
		the
		<a href={resolve('/fraud')}>fraud</a> and <a href={resolve('/bankruptcy')}>failure</a> pages.
	</p>
</section>

<style>
	.head {
		padding-top: 3.5rem;
	}
	.lab {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 2rem;
		padding: 1.5rem;
		margin-bottom: 2rem;
	}
	.lab-left {
		display: grid;
		gap: 0.8rem;
		align-content: start;
		justify-items: center;
	}
	.lab-left > * {
		width: 100%;
	}
	.lab-right {
		display: grid;
		gap: 1rem;
		align-content: start;
	}
	.presets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.row2 {
		display: grid;
		grid-template-columns: 260px 1fr;
		gap: 1rem;
		align-items: center;
	}
	.stats {
		display: grid;
		gap: 0.8rem;
	}
	.stats > div {
		display: grid;
	}
	.stats .stat {
		font-size: 1.8rem;
	}
	.tiny {
		font-size: 0.7rem;
	}
	.small {
		font-size: 0.66rem;
		margin-bottom: 0.2rem;
	}
	.scale-demo {
		display: grid;
		grid-template-columns: 300px 1fr;
		gap: 2rem;
		align-items: center;
		padding: 1.5rem;
		margin: 1rem auto 2rem;
	}
	.tk {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-faint);
	}
	.nulls {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 0.8rem;
		margin: 1rem auto 2rem;
	}
	.nulls figure {
		margin: 0;
		padding: 0.6rem;
		text-align: center;
	}
	figcaption {
		font-size: 0.72rem;
		margin-top: 0.3rem;
	}
	@media (max-width: 900px) {
		.lab,
		.scale-demo {
			grid-template-columns: 1fr;
		}
		.row2 {
			grid-template-columns: 1fr;
		}
	}
</style>
