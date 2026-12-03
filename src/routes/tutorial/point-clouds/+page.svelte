<script lang="ts">
	import Slider from '#lib/components/Slider.svelte';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import { rips, landscapeNorm, covariance, rng, gaussian } from '#lib/tda/index.js';
	import { percentileRanks } from '#lib/tutorial/sim.js';
	import { theme } from '#lib/theme.svelte.js';

	// ---- a window of two return series --------------------------------------------------
	// fixed standard normal draws, so the sliders move the same 50 days smoothly
	const u = rng(4);
	const Z = Array.from({ length: 50 }, () => [gaussian(u), gaussian(u)]);
	let sigma = $state(1);
	let rho = $state(0.4);
	const X = $derived(
		Z.map(([a, b]) => [sigma * a, sigma * (rho * a + Math.sqrt(1 - rho * rho) * b)])
	);
	const C = $derived(covariance(X));
	const trace = $derived(C[0][0] + C[1][1]);
	const corr = $derived(C[0][1] / Math.sqrt(C[0][0] * C[1][1]));
	const mu = $derived([
		X.reduce((a, p) => a + p[0], 0) / X.length,
		X.reduce((a, p) => a + p[1], 0) / X.length
	]);
	const Xn = $derived(
		X.map(([a, b]) => [(a - mu[0]) / Math.sqrt(trace), (b - mu[1]) / Math.sqrt(trace)])
	);
	const L1 = $derived(landscapeNorm(rips(X).h1));
	const meanSq = $derived.by(() => {
		let s = 0;
		let k = 0;
		for (let i = 0; i < X.length; i++)
			for (let j = i + 1; j < X.length; j++) {
				s += (X[i][0] - X[j][0]) ** 2 + (X[i][1] - X[j][1]) ** 2;
				k++;
			}
		return s / k;
	});

	// ---- firm-years of two accounting ratios ---------------------------------------------
	const v = rng(9);
	const firms = Array.from({ length: 260 }, () => {
		// accruals: heavy-tailed (Student t, 2 d.f.); soft assets: skewed (log-normal)
		let w = 0;
		for (let k = 0; k < 2; k++) w += gaussian(v) ** 2;
		const acc = (0.05 * gaussian(v)) / Math.sqrt(w / 2);
		const soft = Math.exp(-0.9 + 0.8 * gaussian(v));
		return [acc, soft];
	});
	const ranks = (() => {
		const a = percentileRanks(firms.map((f) => f[0]));
		const b = percentileRanks(firms.map((f) => f[1]));
		return firms.map((_, i) => [a[i], b[i]]);
	})();
	const extreme = (() => {
		const a = firms.map((f) => Math.abs(f[0]));
		const cut = [...a].sort((x, y) => y - x)[6];
		return firms.map((f) => Math.abs(f[0]) > cut);
	})();
	// canvas colours need resolved values, which the theme store provides
	const resolvedExtreme = $derived(
		extreme.map((e) => (e ? theme.palette.rose || '#f28db6' : null))
	);
	const f3 = (x: number) => x.toFixed(3);
</script>

<svelte:head>
	<title>Data as point clouds · Tutorial · phifa</title>
</svelte:head>

<p>
	Topological data analysis begins with a set of points and a way to measure distances between them.
	Everything that follows in this tutorial, and every study in the paper, starts by deciding what
	the points are. In finance and accounting there are two common answers.
</p>

<h2>A window of returns is a cloud</h2>
<p>
	Take the daily log returns of <M tex="m" /> assets over a window of <M tex="w" /> days. That is a <M
		tex="w \times m"
	/> table. Read each row, one day, as a point in <M tex="\mathbb{'{R}'}^m" />: the window becomes a
	cloud of <M tex="w" /> points. Study 1 follows Gidea and Katz and uses windows of <M
		tex="w = 50"
	/> days of four US index returns, so each window is a cloud of 50 points in <M
		tex="\mathbb{'{R}'}^4"
	/>. Below, two assets stand in for four so that we can draw the cloud.
</p>

<Figure n={1}>
	<div class="demo">
		<div>
			<p class="pane-title">The window as it is</p>
			<PointCloud
				points={X}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={340}
				height={300}
				domain={[-6, 6, -6, 6]}
				label="A window of 50 days of two returns"
			/>
		</div>
		<div>
			<p class="pane-title">Centred and divided by √trace</p>
			<PointCloud
				points={Xn}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={340}
				height={300}
				domain={[-2.6, 2.6, -2.6, 2.6]}
				label="The same window with its scale removed"
			/>
		</div>
	</div>
	<div class="controls">
		<label class="control">
			Volatility σ (daily, %) <span class="val">{sigma.toFixed(2)}</span>
			<Slider min={0.3} max={2.5} step={0.05} bind:value={sigma} />
		</label>
		<label class="control">
			Correlation ρ <span class="val">{rho.toFixed(2)}</span>
			<Slider min={-0.9} max={0.98} step={0.01} bind:value={rho} />
		</label>
	</div>
	<div class="readouts">
		<div>
			<span>trace of <M tex={String.raw`\hat\Sigma`} /></span><b class="gold">{trace.toFixed(2)}</b>
		</div>
		<div><span>sample correlation</span><b class="teal">{corr.toFixed(2)}</b></div>
		<div><span>mean ‖xᵢ − xⱼ‖² / trace</span><b>{(meanSq / trace).toFixed(2)}</b></div>
		<div><span>H₁ norm / trace</span><b class="rose">{f3(L1 / trace)}</b></div>
	</div>
	{#snippet caption()}
		Fifty days of two simulated returns with volatility σ and correlation ρ. Left: the cloud on
		fixed axes, so you see it grow with σ. Right: the same cloud centred and divided by the square
		root of its covariance trace; σ no longer changes it, ρ still does. The last readout is the
		landscape norm of chapter 5 divided by the trace: it ignores σ completely.
	{/snippet}
</Figure>

<h2>Scale and shape</h2>
<p>
	Two numbers summarise how big a cloud is and how it is shaped. Write <M tex="\hat\Sigma" /> for the
	sample covariance of the window.
</p>

<Thm label="Definition" name="scale and shape">
	<p>
		The <em>scale</em> of a cloud is the trace of its covariance, <M
			tex="s^2 = \operatorname{'{tr}'}\hat\Sigma"
		/>, the total variance across all coordinates. Its <em>shape</em> is what is left, <M
			tex="\hat\Sigma / \operatorname{'{tr}'}\hat\Sigma"
		/>, whose eigenvalues <M tex="\ell_1 \ge \dots \ge \ell_m" /> sum to one.
	</p>
</Thm>

<p>
	The trace is a statement about distances: the average squared distance between two points of the
	cloud is exactly <M tex="2\operatorname{'{tr}'}\hat\Sigma" />, which is why the third readout
	above always shows 2.00. Multiply every return by <M tex="c" /> and every distance is multiplied by
	<M tex="c" />, the trace by <M tex="c^2" />, and the correlation does not move. Correlation is
	shape: as <M tex="\rho \to 1" /> the cloud collapses onto a line, as you can see by moving the slider
	to the right.
</p>

<Callout kind="key" title="Why this matters for the paper">
	<p>
		Volatility is scale and correlation is shape. Every topological summary of a return window built
		from distances inherits the scale of the window. Chapter 5 shows that the landscape norm grows
		exactly like the trace, and chapter 6 shows that, for Gaussian and elliptical data, the trace
		and the shape are all the norm can know.
	</p>
</Callout>

<h2>Firm-years and percentile ranks</h2>
<p>
	Studies 2 and 3 use a second kind of cloud. Each firm in each fiscal year, a <em>firm-year</em>,
	is described by a vector of accounting ratios: accruals, changes in receivables and inventory,
	soft assets, size and so on. The data set is a cloud with one point per firm-year.
</p>
<p>
	Raw ratios are a poor coordinate system. They are measured in different units, they drift over the
	decades, and they have heavy tails: a handful of firms with extreme accruals would dominate every
	Euclidean distance. The paper therefore replaces each ratio by its <em>percentile rank</em> within
	the fiscal year. Every coordinate then lies in <M tex="(0, 1)" />, is roughly uniform, and is
	unaffected by how extreme the extremes are. Ranking within the year’s cross-section also uses no
	information from the future.
</p>

<Figure n={2}>
	<div class="demo">
		<div>
			<p class="pane-title">Raw ratios</p>
			<PointCloud
				points={firms}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={340}
				height={300}
				colors={resolvedExtreme}
				label="Firm-years in raw ratios"
			/>
		</div>
		<div>
			<p class="pane-title">Percentile ranks</p>
			<PointCloud
				points={ranks}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={340}
				height={300}
				domain={[0, 1, 0, 1]}
				colors={resolvedExtreme}
				label="The same firm-years in percentile ranks"
			/>
		</div>
	</div>
	{#snippet caption()}
		260 simulated firm-years: accruals (horizontal, heavy-tailed) against soft assets (vertical,
		skewed). In raw units the six firms with the most extreme accruals (rose) stretch the axis and
		squeeze everyone else into a thin band. In ranks they sit at the edges, and distances between
		ordinary firms become visible.
	{/snippet}
</Figure>

<p>
	With ranks in hand, the distance between two firm-years is the ordinary Euclidean distance between
	their rank vectors. Study 2 uses fifteen ranked coordinates for its local features and seven for
	its Ball Mapper map; Study 3 uses five, the closest analogues of the Altman Z-score ratios.
</p>

<Callout kind="note" title="Other constructions">
	<p>
		The literature also builds clouds from a single series by <em>delay embedding</em>, the points <M
			tex="(x_t, x_{'{t+1}'}, \dots, x_{'{t+d-1}'})"
		/>, and builds networks of assets from correlations with the distance <M
			tex="\sqrt{'{2(1-\\rho_{ij})}'}"
		/>. Study 1 uses delay embeddings of the S&amp;P 500 and of Bitcoin in its panel of ten
		universes.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		You double every return in a window. What happens to the trace of the covariance and to the
		correlation?
	</summary>
	<p>
		The trace is multiplied by four, because every variance is multiplied by four. The correlation
		does not change: it is a ratio in which the factor cancels. Every pairwise distance doubles.
	</p>
</details>
<details class="check">
	<summary>
		Why are the ratios ranked within each fiscal year rather than over the whole panel?
	</summary>
	<p>
		Ratios drift over time and across the business cycle, so a pooled rank would partly encode the
		year. Ranking within the year also means that a firm-year’s coordinates use only data available
		in that year, so nothing leaks from the future into a model that is evaluated on later years.
	</p>
</details>
<details class="check">
	<summary>
		A cloud lies almost on a straight line. What does that say about the eigenvalues ℓ of its shape?
	</summary>
	<p>
		One eigenvalue is close to one and the others close to zero: almost all of the variance is in
		one direction. For four equicorrelated assets this happens as the correlation approaches one.
	</p>
</details>
