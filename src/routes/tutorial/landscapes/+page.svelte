<script lang="ts">
	import Segmented from '#lib/components/Segmented.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import LinePlot from '#lib/components/tutorial/LinePlot.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import {
		rips,
		landscapeNorm,
		landscapeLayers,
		landscapeNormNumeric,
		totalPersistence,
		finite
	} from '#lib/tda/index.js';
	import { presets, circle } from '#lib/clouds.js';
	import { resolve } from '$app/paths';

	// ---- tents and layers ------------------------------------------------------------------
	const names = ['Gaussian noise', 'Two loops', 'Noisy circle', 'Figure eight'];
	let preset = $state('Gaussian noise');
	let points = $state<number[][]>(presets['Gaussian noise']());
	let K = $state(3);
	const h1 = $derived(finite(rips(points).h1));
	const hi = $derived(Math.max(0.2, ...h1.map((p) => p.death)) * 1.04);
	const grid = $derived(Array.from({ length: 240 }, (_, i) => (i / 239) * hi));
	const layers = $derived(landscapeLayers(h1, grid, K));
	const peak = $derived(Math.max(0.05, ...h1.map((p) => (p.death - p.birth) / 2)) * 1.12);
	// drawn at the measured width, so the tick labels keep their size on a phone
	let tw = $state(0);
	const W = $derived(tw > 0 ? tw : 640);
	const H = $derived(Math.round(Math.min(230, Math.max(180, W * 0.5))));
	const m = $derived({ l: W < 480 ? 14 : 40, r: 12, t: 10, b: 30 });
	const sx = (v: number) => m.l + (v / hi) * (W - m.l - m.r);
	const sy = (v: number) => H - m.b - (v / peak) * (H - m.t - m.b);
	const layerColours = [
		'var(--gold-bright)',
		'var(--rose)',
		'var(--violet)',
		'var(--blue)',
		'var(--teal)'
	];
	const closed = $derived(h1.reduce((a, p) => a + (p.death - p.birth) ** 2, 0) / 4);
	const numeric = $derived(landscapeNormNumeric(h1, 1, 6000));
	const closed2 = $derived(Math.sqrt(h1.reduce((a, p) => a + (p.death - p.birth) ** 3, 0) / 12));
	function load(name: string) {
		preset = name;
		points = presets[name]();
	}

	// ---- scaling -----------------------------------------------------------------------------
	const base = circle(22, 1, 0.08, 21);
	const baseL1 = landscapeNorm(rips(base).h1, 1);
	const baseL2 = landscapeNorm(rips(base).h1, 2);
	const baseTP = totalPersistence(rips(base).h1);
	let c = $state(1.4);
	const scaled = $derived(base.map(([x, y]) => [c * x, c * y]));
	const sd = $derived(rips(scaled).h1);
	const r1 = $derived(landscapeNorm(sd, 1) / baseL1);
	const r2 = $derived(landscapeNorm(sd, 2) / baseL2);
	const rTP = $derived(totalPersistence(sd) / baseTP);
	const cs = Array.from({ length: 61 }, (_, i) => 0.25 + (i / 60) * 1.75);
	const curves = $derived([
		{
			pts: cs.map((x) => [x, x * x] as [number, number]),
			color: 'var(--gold-bright)',
			label: 'c²  (L¹ norm)'
		},
		{
			pts: cs.map((x) => [x, Math.pow(x, 1.5)] as [number, number]),
			color: 'var(--violet)',
			label: 'c^1.5  (L² norm)',
			dash: '5 4'
		},
		{
			pts: cs.map((x) => [x, x] as [number, number]),
			color: 'var(--teal)',
			label: 'c  (total persistence)',
			dash: '2 3'
		},
		{ pts: [[c, r1]] as [number, number][], color: 'var(--gold-bright)', dots: true },
		{ pts: [[c, r2]] as [number, number][], color: 'var(--violet)', dots: true },
		{ pts: [[c, rTP]] as [number, number][], color: 'var(--teal)', dots: true }
	]);
</script>

<svelte:head>
	<title>Landscapes and norms · Tutorial · phifa</title>
</svelte:head>

<p>
	A diagram is a set of points, and sets of points are awkward for statistics: they have no average
	and no natural distance to a regression. Persistence landscapes turn a diagram into a function, so
	that diagrams can be averaged, and a norm of the function into a single number. The landscape norm
	is the statistic of Study 1 and of most of the finance literature since Gidea and Katz.
</p>

<h2>From pairs to tents</h2>
<p>
	Replace each pair <M tex="(b, d)" /> by a tent, a function that rises with slope one from <M
		tex="b"
	/>, peaks at the midpoint, and falls back to zero at <M tex="d" />:
</p>
<M
	display
	tex={String.raw`f_{(b,d)}(t) = \max\{0,\ \min(t - b,\ d - t)\}, \qquad \text{height } h = \tfrac{d-b}{2}.`}
/>

<Thm label="Definition" name="persistence landscape; Bubenik">
	<p>
		The landscape of a diagram <M tex="D" /> is the sequence of functions <M
			tex={String.raw`\lambda_k(t) = \operatorname{kmax}_{(b,d) \in D} f_{(b,d)}(t)`}
		/>, where kmax is the <M tex="k" />-th largest value. Its <M tex={String.raw`L^p`} /> norm is <M
			tex={String.raw`\|\lambda\|_p = \big(\sum_k \int \lambda_k(t)^p\, dt\big)^{1/p}`}
		/>.
	</p>
</Thm>

<Figure n={1} wide>
	<div class="controls">
		<Segmented
			size="sm"
			options={names}
			value={preset || null}
			onchange={load}
			label="Point cloud"
		/>
		<label class="control">
			Layers drawn <span class="val">{K}</span>
			<Slider min={1} max={5} step={1} bind:value={K} />
		</label>
	</div>
	<div class="demo land">
		<div>
			<PointCloud
				{points}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={220}
				height={220}
				editable
				onchange={(p) => (points = p)}
				label="Point cloud"
			/>
		</div>
		<div class="tents-wrap" bind:clientWidth={tw}>
			<svg
				viewBox="0 0 {W} {H}"
				width={W}
				height={H}
				class="tents"
				role="img"
				aria-label="Tents and landscape layers"
			>
				<rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="var(--plot-bg)" />
				<line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--line-strong)" />
				{#each h1 as p, i (i)}
					<polyline
						points="{sx(p.birth)},{sy(0)} {sx((p.birth + p.death) / 2)},{sy(
							(p.death - p.birth) / 2
						)} {sx(p.death)},{sy(0)}"
						fill="none"
						stroke="var(--ink-ghost)"
						stroke-width="1"
					/>
				{/each}
				{#each layers as L, k (k)}
					<path
						d={L.map(
							(v, i) => `${i ? 'L' : 'M'}${sx(grid[i]).toFixed(1)},${sy(v).toFixed(1)}`
						).join('')}
						fill={k === 0 ? 'var(--gold-soft)' : 'none'}
						stroke={layerColours[k]}
						stroke-width={k === 0 ? 2 : 1.5}
					/>
				{/each}
				{#each [0, 0.25, 0.5, 0.75, 1] as f (f)}
					<text x={sx(f * hi)} y={H - m.b + 14} text-anchor="middle" class="tick">
						{(f * hi).toFixed(2)}
					</text>
				{/each}
				<text x={(m.l + W - m.r) / 2} y={H - 2} text-anchor="middle" class="axis">t (scale)</text>
			</svg>
		</div>
	</div>
	<div class="readouts">
		<div><span>H₁ pairs</span><b>{h1.length}</b></div>
		<div><span>¼ Σ (d − b)²</span><b class="gold">{closed.toFixed(4)}</b></div>
		<div><span>∫ landscape, numerically</span><b class="gold">{numeric.toFixed(4)}</b></div>
		<div><span>‖λ‖₂ = (Σ (d − b)³ / 12)^½</span><b class="violet">{closed2.toFixed(4)}</b></div>
	</div>
	{#snippet caption()}
		Grey: one tent for each H₁ pair of the cloud. Coloured: the first {K} landscape layers (gold λ₁, then
		rose, violet, blue, teal), which at every t are the tents’ values sorted from the top. The two gold
		readouts compute the L¹ norm two ways, by the closed form and by integrating the landscape on a grid;
		they agree to the precision of the grid.
	{/snippet}
</Figure>

<h2>An identity behind Proposition 1</h2>
<p>
	The layers are the tents, re-sorted at each <M tex="t" />. Summing over layers therefore gives the
	sum over tents, at every <M tex="t" />, and integrating a tent of height <M tex="h" /> gives <M
		tex="h^2"
	/>:
</p>

<Thm label="Proposition 1" name="landscape norms are power sums of persistence">
	<p>
		For a finite diagram with pairs <M tex={String.raw`(b_i, d_i)`} /> and <M
			tex={String.raw`1 \le p < \infty`}
		/>,
	</p>
	<M
		display
		tex={String.raw`\|\lambda\|_p^p = \sum_i \frac{2\, h_i^{p+1}}{p+1},\quad h_i = \frac{d_i - b_i}{2};\qquad \|\lambda\|_1 = \tfrac14 \sum_i (d_i - b_i)^2,\quad \|\lambda\|_2^2 = \tfrac1{12}\sum_i (d_i-b_i)^3.`}
	/>
</Thm>

<p>
	So the landscape norm is a weighted power sum of bar lengths. It weights long bars more than total
	persistence <M tex={String.raw`\sum_i (d_i - b_i)`} /> does, but it knows nothing about where the bars
	are, only how long they are. (Software that keeps only the first few layers breaks the identity when
	many bars overlap; the paper uses all layers, and so does this site.)
</p>

<h2>Scale is not shape</h2>
<p>
	Multiply every point of a cloud by <M tex="c > 0" />. Every distance, hence every birth and every
	death, is multiplied by <M tex="c" />, and by the identity
</p>
<M
	display
	tex={String.raw`\|\lambda\|_1 \mapsto c^2\, \|\lambda\|_1, \qquad \|\lambda\|_2 \mapsto c^{3/2}\, \|\lambda\|_2, \qquad \textstyle\sum_i (d_i - b_i) \mapsto c \sum_i (d_i - b_i).`}
/>

<Figure n={2}>
	<div class="demo">
		<div>
			<PointCloud
				points={scaled}
				eps={0.6 * c}
				width={300}
				height={300}
				domain={[-2.4, 2.4, -2.4, 2.4]}
				showBalls={false}
				label="The same loop at scale c"
			/>
		</div>
		<div>
			<LinePlot
				series={curves}
				cursor={c}
				xDomain={[0.25, 2]}
				yDomain={[0, 4.2]}
				xLabel="scale factor c"
				yLabel="ratio to c = 1"
				height={260}
				label="Norm against scale"
			/>
		</div>
	</div>
	<div class="controls">
		<label class="control">
			Scale factor c <span class="val">{c.toFixed(2)}</span>
			<Slider min={0.25} max={2} step={0.01} bind:value={c} />
		</label>
	</div>
	{#snippet caption()}
		One noisy circle, scaled by c. The dots are the computed ratios of three summaries to their
		values at c = 1; the lines are c², c^1.5 and c. The dots sit exactly on the lines: the summaries
		measure size as much as shape.
	{/snippet}
</Figure>

<p>
	For a return window, multiplying returns by <M tex="c" /> multiplies the covariance trace by <M
		tex="c^2"
	/>, the same factor as the <M tex={String.raw`L^1`} /> norm. When volatility doubles, the norm quadruples,
	with no change of shape at all. That is why Study 1 asks how much of the norm is second-moment information
	before asking anything else.
</p>

<Callout kind="paper" title="In the paper">
	<p>
		Proposition 1 is stated and proved in §2.2. Study 1 uses the <M tex={String.raw`L^1`} /> and <M
			tex={String.raw`L^2`}
		/> norms of the full <M tex="H_1" /> landscape of 50-day windows;
		<a href={resolve('/markets')}>the markets page</a> shows how closely the norm tracks volatility.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>A diagram has two H₁ pairs, (0.2, 0.6) and (0.3, 0.4). What is ‖λ‖₁?</summary>
	<p>¼ (0.4² + 0.1²) = ¼ (0.16 + 0.01) = 0.0425.</p>
</details>
<details class="check">
	<summary>
		Two diagrams have the same multiset of bar lengths but different births. Can their landscape
		norms differ?
	</summary>
	<p>
		No. By the identity the norm depends only on the lengths d − b. Their landscapes, as functions,
		do differ.
	</p>
</details>
<details class="check">
	<summary>
		Daily volatility rises from 1% to 3% while correlations stay fixed. By how much does the
		expected L¹ norm rise?
	</summary>
	<p>
		By a factor of 9, the square of 3, if nothing else about the shape of the window changes. A
		“rising norm” before a crisis can be nothing more than rising volatility.
	</p>
</details>

<style>
	.demo.land {
		grid-template-columns: 220px minmax(0, 1fr);
		align-items: center;
	}
	.tents-wrap {
		min-width: 0;
	}
	.tents {
		width: 100%;
		height: auto;
		display: block;
	}
	.tick {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
	}
	.axis {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	:global(.readouts b.violet) {
		color: var(--violet);
	}
	@media (max-width: 640px) {
		.demo.land {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
