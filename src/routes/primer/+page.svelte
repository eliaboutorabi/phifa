<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { PlaygroundIcon, TutorialIcon, PlayIcon, PauseIcon } from '#lib/icons.js';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import PersistenceDiagram from '#lib/components/PersistenceDiagram.svelte';
	import Barcode from '#lib/components/Barcode.svelte';
	import LandscapePlot from '#lib/components/LandscapePlot.svelte';
	import M from '#lib/components/M.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { onDestroy } from 'svelte';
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
		eps = Math.min(eps, maxDeath);
	}

	// ---- sweep: let ε grow across the whole filtration in about four seconds ------
	let playing = $state(false);
	let raf = 0;
	function stop() {
		playing = false;
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	}
	function play() {
		if (playing) return stop();
		if (eps >= maxDeath * 0.98) eps = 0;
		playing = true;
		let last = performance.now();
		const tick = (now: number) => {
			const dt = Math.min(64, now - last);
			last = now;
			eps = Math.min(maxDeath, eps + (maxDeath * dt) / 4200);
			if (eps >= maxDeath) return stop();
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
	}
	onDestroy(stop);

	// ---- scaling demo: the same cloud at scale c ---------------------------
	let c = $state(1);
	const base = circle(20, 1, 0.08, 21);
	const baseL1 = landscapeNorm(rips(base).h1, 1);
	const scaled = $derived(base.map(([x, y]) => [c * x, c * y]));
	const scaledL1 = $derived(landscapeNorm(rips(scaled).h1, 1));
	const curve = Array.from({ length: 61 }, (_, i) => 0.25 + (i / 60) * 1.75);
	// the chart is drawn at the width of its column
	let sw = $state(0);
	const SW = $derived(sw > 0 ? sw : 420);
	const SH = $derived(Math.round(Math.min(260, Math.max(200, SW * 0.55))));
	const sm = { l: 38, r: 14, t: 34, b: 34 };
	const cx = (v: number) => sm.l + ((v - 0.25) / 1.75) * (SW - sm.l - sm.r);
	const cy = (L: number) => SH - sm.b - (L / (4 * baseL1)) * (SH - sm.t - sm.b);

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

<section class="plate page-head">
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

<section class="wide pg panel">
	<div class="pg-left">
		<Segmented
			size="sm"
			options={Object.keys(presets)}
			value={preset || null}
			onchange={load}
			label="Preset point clouds"
		/>
		<div class="cloud">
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
		</div>
		<div class="eps-row">
			<button
				class="icon-btn play"
				aria-label={playing ? 'Pause the sweep' : 'Sweep ε across the filtration'}
				title={playing ? 'Pause' : 'Sweep ε from 0 to the last death'}
				onclick={play}
			>
				<Icon icon={playing ? PauseIcon : PlayIcon} size={14} />
			</button>
			<label class="control">
				<span>Scale ε <span class="faint">(balls of radius ε/2)</span></span>
				<span class="val">{eps.toFixed(2)}</span>
				<Slider min={0} max={maxDeath} step={0.005} bind:value={eps} oninput={stop} />
			</label>
		</div>
		<p class="counts ui">
			<span class="chip">
				<i style:background="var(--teal)"></i>{h0Alive} component{h0Alive === 1 ? '' : 's'}
			</span>
			<span class="chip">
				<i style:background="var(--rose)"></i>{h1Alive} loop{h1Alive === 1 ? '' : 's'}
			</span>
			<span class="faint">{dgm.stats.edges} edges · computed in {dgm.stats.ms.toFixed(1)} ms</span>
		</p>
		<p class="figure-caption">
			Drag a point to move it; shift-click empty space to add one. An edge joins two points within ε
			of each other and a triangle fills in when all three edges are present (the Vietoris–Rips
			complex). Click a rose point in the diagram to see the edge that creates that loop.
		</p>
	</div>
	<div class="pg-right">
		<div>
			<p class="pane-label">Barcode</p>
			<Barcode h0={dgm.h0} h1={dgm.h1} {eps} max={maxDeath} width={520} />
		</div>
		<div class="row2">
			<div>
				<p class="pane-label">Persistence diagram</p>
				<PersistenceDiagram
					h0={dgm.h0}
					h1={dgm.h1}
					{eps}
					max={maxDeath}
					size={250}
					{selected}
					onselect={(p) => (selected = p)}
				/>
			</div>
			<dl class="stats">
				<div>
					<dt>H₁ pairs</dt>
					<dd>{dgm.h1.length}</dd>
				</div>
				<div>
					<dt>Landscape ‖λ‖₁</dt>
					<dd>{L1.toPrecision(3)}</dd>
				</div>
				<div>
					<dt>H₁ entropy</dt>
					<dd>{persistenceEntropy(dgm.h1).toFixed(2)}</dd>
				</div>
			</dl>
		</div>
		<div>
			<p class="pane-label">Persistence landscape (H₁)</p>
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
		<em>persistence landscape</em> of Bubenik stacks the “tent” functions of the pairs and keeps the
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
	<div class="sd-left">
		<PointCloud
			points={scaled}
			eps={0.6}
			domain={[-2.4, 2.4, -2.4, 2.4]}
			width={260}
			height={260}
			showBalls={false}
			label="The same loop at scale c"
		/>
		<label class="control">
			<span>Scale c</span>
			<span class="val">{c.toFixed(2)}</span>
			<Slider min={0.25} max={2} step={0.01} bind:value={c} />
		</label>
	</div>
	<figure class="sd-right" bind:clientWidth={sw}>
		<svg
			viewBox="0 0 {SW} {SH}"
			width={SW}
			height={SH}
			role="img"
			aria-label="Landscape norm against scale"
		>
			{#each [0.5, 1, 1.5, 2] as v (v)}
				<line x1={cx(v)} x2={cx(v)} y1={sm.t - 6} y2={SH - sm.b} stroke="var(--line-faint)" />
				<text x={cx(v)} y={SH - sm.b + 15} class="tk" text-anchor="middle">{v}</text>
			{/each}
			<line x1={sm.l} x2={SW - sm.r} y1={SH - sm.b} y2={SH - sm.b} stroke="var(--line)" />
			<path
				d={curve
					.map((x, i) => `${i ? 'L' : 'M'}${cx(x).toFixed(1)},${cy(x * x * baseL1).toFixed(1)}`)
					.join('')}
				fill="none"
				stroke="var(--gold)"
				stroke-width="1.2"
				stroke-dasharray="3 3"
			/>
			<line
				x1={cx(c)}
				x2={cx(c)}
				y1={cy(scaledL1)}
				y2={SH - sm.b}
				stroke="var(--rose)"
				stroke-opacity="0.35"
			/>
			<circle
				cx={cx(c)}
				cy={cy(scaledL1)}
				r="5"
				fill="var(--rose)"
				stroke="var(--bg-1)"
				stroke-width="1.5"
			/>
			<text x={SW - sm.r} y={SH - 4} class="tk" text-anchor="end">scale c</text>
			<text x={sm.l} y={14} class="tk strong">
				‖λ‖₁ = {scaledL1.toPrecision(3)}
				<tspan class="tk">= c² × {baseL1.toPrecision(3)}</tspan>
			</text>
		</svg>
		<figcaption class="figure-caption">
			The rose dot is the H₁ landscape norm computed from scratch at each scale; the dashed curve is
			c² times its value at c = 1. They coincide exactly.
		</figcaption>
	</figure>
</section>

<section class="prose">
	<h2>Noise has loops too</h2>
	<p>
		The second fact the reader should keep in mind is that pure noise produces H₁ pairs. Below are
		six samples of 50 independent Gaussian points; every one has a handful of short loops and a
		positive landscape norm. A test that compares a market’s topology with “no topology” will always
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
	.tut-link {
		margin-top: 1.4rem;
	}
	.pg {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 2.25rem;
		padding: 1.4rem 1.5rem 1.5rem;
		margin-bottom: 2.5rem;
	}
	.pg-left {
		display: grid;
		gap: 0.9rem;
		align-content: start;
		min-width: 0;
	}
	.cloud {
		display: flex;
		justify-content: center;
		padding: 0.25rem 0;
	}
	.eps-row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.9rem;
		align-items: end;
	}
	.play {
		margin-bottom: -0.2rem;
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
		margin: 0;
		font-size: 0.74rem;
	}
	.counts .chip {
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.counts .chip i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
	}
	.counts .faint {
		margin-left: auto;
	}
	.pg-left .figure-caption {
		margin: 0.2rem 0 0;
	}
	.pg-right {
		display: grid;
		gap: 1.4rem;
		align-content: start;
		min-width: 0;
		border-left: 1px solid var(--line-faint);
		padding-left: 2.25rem;
	}
	.pane-label {
		font-family: var(--font-ui);
		font-size: 0.66rem;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ink-faint);
		margin: 0 0 0.5rem;
	}
	.row2 {
		display: grid;
		grid-template-columns: minmax(0, 250px) minmax(0, 1fr);
		gap: 1.5rem;
		align-items: center;
	}
	.stats {
		display: grid;
		gap: 1.1rem;
		margin: 0;
	}
	.stats div {
		display: grid;
		gap: 0.1rem;
	}
	.stats dt {
		order: 2;
		font-family: var(--font-ui);
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.stats dd {
		order: 1;
		margin: 0;
		font-family: var(--font-elegant);
		font-size: 1.65rem;
		line-height: 1.05;
		color: var(--gold-bright);
		font-variant-numeric: lining-nums tabular-nums;
	}
	.scale-demo {
		display: grid;
		grid-template-columns: 260px minmax(0, 1fr);
		gap: 2.25rem;
		align-items: center;
		padding: 1.5rem 1.6rem;
		margin: 1.25rem auto 2.5rem;
	}
	.sd-left {
		display: grid;
		gap: 0.9rem;
	}
	.sd-right {
		margin: 0;
		min-width: 0;
	}
	.sd-right svg {
		display: block;
		overflow: visible;
	}
	.tk {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.tk.strong {
		font-size: 11.5px;
		fill: var(--ink-bright);
	}
	.nulls {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.75rem;
		margin: 1.25rem auto 2.5rem;
	}
	.nulls figure {
		margin: 0;
		padding: 0.7rem 0.7rem 0.6rem;
		text-align: center;
	}
	figcaption {
		font-size: 0.72rem;
		margin-top: 0.35rem;
	}
	@media (max-width: 960px) {
		.pg,
		.scale-demo {
			grid-template-columns: minmax(0, 1fr);
		}
		.nulls {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.pg-right {
			border-left: 0;
			padding-left: 0;
			border-top: 1px solid var(--line-faint);
			padding-top: 1.4rem;
		}
		.sd-left {
			max-width: 340px;
			width: 100%;
			justify-self: center;
		}
	}
	@media (max-width: 640px) {
		.pg {
			padding: 1rem;
			gap: 1.5rem;
		}
		.row2 {
			grid-template-columns: minmax(0, 1fr);
		}
		.stats {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.75rem;
		}
		.stats dd {
			font-size: 1.35rem;
		}
		.scale-demo {
			padding: 1rem;
		}
		.counts .faint {
			margin-left: 0;
			width: 100%;
		}
		.nulls {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.5rem;
		}
	}
</style>
