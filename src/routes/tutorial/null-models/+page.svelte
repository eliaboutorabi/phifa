<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import Histogram from '#lib/components/tutorial/Histogram.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { PlayIcon, ShuffleIcon } from '#lib/icons.js';
	import { rips, landscapeNorm } from '#lib/tda/index.js';
	import {
		equicorr,
		studentCloud,
		gaussianTwin,
		ellipticalTwin,
		permutationTwin,
		rankBelow
	} from '#lib/tutorial/sim.js';
	import P from '../../../../results/markets_panel.json';
	import TC from '../../../../results/markets_twin_calibration.json';

	type Twin = 'perm' | 'gauss' | 'ellip';
	const twins: { key: Twin; label: string; keeps: string; colour: string }[] = [
		{
			key: 'perm',
			label: 'Permutation',
			keeps: 'each coordinate’s values',
			colour: 'var(--ink-faint)'
		},
		{ key: 'gauss', label: 'Gaussian', keeps: 'mean and covariance', colour: 'var(--blue)' },
		{
			key: 'ellip',
			label: 'Elliptical',
			keeps: 'covariance and every point’s radius',
			colour: 'var(--teal)'
		}
	];
	const draw = (k: Twin, X: number[][], s: number) =>
		k === 'perm'
			? permutationTwin(X, s)
			: k === 'gauss'
				? gaussianTwin(X, s)
				: ellipticalTwin(X, s);
	const norm = (X: number[][]) => landscapeNorm(rips(X).h1, 1);
	const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

	// ---- the model: Student-t windows of 50 points in four dimensions ------------------------
	const nus = [3, 4, 6, 10, Infinity];
	let nuIdx = $state(1);
	let rho = $state(0.4);
	let rhoPending = $state(0.4);
	let seed = $state(1);
	const nu = $derived(nus[nuIdx]);
	const nuLabel = (v: number) => (Number.isFinite(v) ? String(v) : '∞ (Gaussian)');
	const B = 19;

	// ---- one window and its twins, computed a few at a time ----------------------------------
	const X = $derived(studentCloud(50, equicorr(4, rho), nu, 1000 + seed));
	const shown = $derived({
		perm: permutationTwin(X, 7),
		gauss: gaussianTwin(X, 7),
		ellip: ellipticalTwin(X, 7)
	});
	let one = $state<{ obs: number; perm: number[]; gauss: number[]; ellip: number[] }>({
		obs: 0,
		perm: [],
		gauss: [],
		ellip: []
	});
	let job = 0;
	async function runOne(Xw: number[][]) {
		const my = ++job;
		const out = {
			obs: norm(Xw),
			perm: [] as number[],
			gauss: [] as number[],
			ellip: [] as number[]
		};
		for (let b = 0; b < B; b++) {
			for (const t of twins) out[t.key].push(norm(draw(t.key, Xw, 31 * b + 5)));
			if (b % 3 === 2 || b === B - 1) {
				if (my !== job) return;
				one = { ...out, perm: [...out.perm], gauss: [...out.gauss], ellip: [...out.ellip] };
				await frame();
			}
		}
	}
	$effect(() => {
		runOne(X);
	});
	const proj = (Y: number[][]) => Y.map((p) => [p[0], p[1]]);
	const dom = $derived.by((): [number, number, number, number] => {
		// a robust frame: the 90th percentile of |coordinate|, so a few far points do not shrink the core
		const a = X.flatMap((p) => [Math.abs(p[0]), Math.abs(p[1])]).sort((u, v) => u - v);
		const r = a[Math.floor(0.9 * (a.length - 1))] * 2.2;
		return [-r, r, -r, r];
	});

	// ---- many windows ------------------------------------------------------------------------
	const NW = 30;
	let ranks = $state<Record<Twin, number[]>>({ perm: [], gauss: [], ellip: [] });
	let progress = $state(0);
	let running = $state(false);
	let batch = 0;
	async function runMany() {
		const my = ++batch;
		running = true;
		progress = 0;
		const out: Record<Twin, number[]> = { perm: [], gauss: [], ellip: [] };
		ranks = { perm: [], gauss: [], ellip: [] };
		const nuNow = nu;
		const rhoNow = rho;
		for (let w = 0; w < NW; w++) {
			const Xw = studentCloud(50, equicorr(4, rhoNow), nuNow, 5000 + w);
			const obs = norm(Xw);
			for (const t of twins) {
				const nulls = Array.from({ length: B }, (_, b) =>
					norm(draw(t.key, Xw, 97 * w + 13 * b + 1))
				);
				out[t.key].push(rankBelow(obs, nulls));
				await frame();
				if (my !== batch) return;
			}
			ranks = { perm: [...out.perm], gauss: [...out.gauss], ellip: [...out.ellip] };
			progress = (w + 1) / NW;
		}
		running = false;
	}
	onDestroy(() => {
		job++;
		batch++;
	});
	const share = (r: number[], k: number) =>
		r.length ? r.filter((v) => v === k).length / r.length : 0;
	const pct = (x: number) => `${Math.round(100 * x)}%`;
	const pct1 = (x: number) => `${(100 * x).toFixed(1)}%`;

	// ---- the paper's panel, for the callout ------------------------------------------------------
	const U = Object.values(P.universes);
	const gBelow = U.map((u) => u.calibration.norm_gauss.below);
	const ellipOk = U.filter((u) => u.calibration.norm_ellip.below_ci[0] <= 5 / 101).length;
	// after calibrating the elliptical-twin test itself against truly elliptical windows
	const ellipCal =
		Object.keys(TC.universes).length -
		new Set([...TC.departs_below, ...TC.departs_above]).size;
</script>

<svelte:head>
	<title>Null models and twins · Tutorial · phifa</title>
</svelte:head>

<p>
	Chapter 4 ended with a warning: noise has bars too, so a diagram means little on its own. To claim
	that a cloud has topological structure you must say <em>compared with what</em>. This chapter
	builds the comparison clouds the paper uses, and shows that the choice decides the answer.
</p>

<h2>Twins and the rank test</h2>
<p>
	A <em>null model</em> is a way of drawing clouds that share some chosen properties with the data
	and nothing else. We call such clouds <em>twins</em>. If the observed cloud had no structure
	beyond those properties, it would be just one more draw from the same law as its twins, and its
	statistic would be equally likely to fall anywhere among theirs.
</p>

<Thm label="The rank test" name="exact level">
	<p>
		Draw <M tex="B" /> twins and let <M tex="k" /> be the number whose statistic lies below the observed
		one. If the observed cloud and its twins are exchangeable, <M tex="k" /> is uniform on <M
			tex={String.raw`\{0, 1, \dots, B\}`}
		/>, so
	</p>
	<M display tex={String.raw`\Pr(k = B) = \Pr(k = 0) = \frac{1}{B+1}.`} />
	<p>
		With <M tex="B = 19" />, "above every twin" has probability exactly 5% under the null, whatever
		the statistic. The paper uses <M tex="B = 100" /> and counts of at least 96 or at most 4, each of
		probability <M tex="5/101" />.
	</p>
</Thm>

<p>
	The test is only as good as the twins. Each kind of twin keeps something and destroys the rest,
	and the test can only detect what was destroyed. Three choices:
</p>

<ul>
	<li>
		<strong>Permutation twins</strong> shuffle the values of each coordinate separately. They keep each
		asset's own returns and destroy every dependence between assets, including plain correlation.
	</li>
	<li>
		<strong>Gaussian twins</strong> draw from <M tex={String.raw`N(\hat\mu, \hat\Sigma)`} />. They
		keep the mean and covariance and destroy everything else, including heavy tails.
	</li>
	<li>
		<strong>Elliptical twins</strong> whiten each point, <M
			tex={String.raw`y_i = L^{-1}(x_i - \hat\mu)`}
		/> with <M tex={String.raw`\hat\Sigma = LL^\top`} />, keep its length and give it a uniformly
		random direction: <M tex={String.raw`x^*_i = \hat\mu + \|y_i\|\, L\, u_i`} />. They keep the
		covariance and every point's radius, the tails included, and destroy every other kind of
		structure.
	</li>
</ul>

<h2>What a Gaussian twin knows</h2>
<p>
	Rips diagrams depend only on distances, which do not change under translation or rotation and
	scale with the data. That gives a clean description of the Gaussian null.
</p>

<Thm label="Proposition 2" name="Gaussian twins factorise">
	<p>
		Let <M tex={String.raw`\Sigma = s^2 Q\Lambda Q^\top`} /> with <M
			tex={String.raw`s^2 = \operatorname{tr}\Sigma`}
		/> and eigenvalues <M tex={String.raw`\ell_j`} /> summing to one. For <M tex="n" /> independent <M
			tex={String.raw`N(\mu, \Sigma)`}
		/> points the diagram has the law of <M tex="s" /> times the diagram of <M
			tex={String.raw`n`}
		/> standard points with covariance <M tex={String.raw`\Lambda`} />. In particular
	</p>
	<M
		display
		tex={String.raw`\mathbb{E}\,\|\lambda\|_1 = \operatorname{tr}(\Sigma)\cdot \varphi_n(\ell).`}
	/>
</Thm>

<p>
	The expected norm is volatility times a function of the shape alone. As correlation rises the
	cloud flattens, loops get rarer and <M tex={String.raw`\varphi_n`} /> falls. Proposition 3 says the
	same for every elliptical law, the Student-<M tex="t" /> among them, with a factor <M
		tex={String.raw`\varphi_n(\ell; F)`}
	/> that also depends on the tails. Heavy tails put most points in a dense core and send a few far out,
	and neither makes long loops: at the same covariance, a heavy-tailed cloud has a smaller norm than a
	Gaussian one.
</p>

<h2>One window, three kinds of twin</h2>

<Figure n={1} wide>
	<div class="controls">
		<label class="control">
			Tail weight: Student-t degrees of freedom ν <span class="val">{nuLabel(nu)}</span>
			<input type="range" min="0" max="4" step="1" bind:value={nuIdx} />
		</label>
		<label class="control">
			Correlation ρ <span class="val">{rhoPending.toFixed(2)}</span>
			<input
				type="range"
				min="0"
				max="0.9"
				step="0.05"
				bind:value={rhoPending}
				onchange={() => (rho = rhoPending)}
			/>
		</label>
		<button class="btn" onclick={() => (seed += 1)}>
			<Icon icon={ShuffleIcon} size={15} />New window
		</button>
	</div>
	<div class="demo four">
		<div>
			<p class="pane-title">The window</p>
			<PointCloud
				points={proj(X)}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={210}
				height={210}
				domain={dom}
				label="The observed window"
			/>
		</div>
		{#each twins as t (t.key)}
			<div>
				<p class="pane-title">{t.label} twin</p>
				<PointCloud
					points={proj(shown[t.key])}
					eps={0}
					showBalls={false}
					showSimplices={false}
					width={210}
					height={210}
					domain={dom}
					label={`${t.label} twin`}
				/>
			</div>
		{/each}
	</div>
	<div class="strips">
		{#each twins as t (t.key)}
			{@const vals = one[t.key]}
			{@const lo = Math.min(one.obs, ...vals)}
			{@const hi = Math.max(one.obs, ...vals)}
			{@const sx = (v: number) => 4 + ((v - lo) / Math.max(1e-12, hi - lo)) * 92}
			{@const k = rankBelow(one.obs, vals)}
			<div class="strip">
				<span class="strip-label ui">{t.label}</span>
				<svg viewBox="0 0 100 10" preserveAspectRatio="none" class="strip-svg" aria-hidden="true">
					<line
						x1="0"
						x2="100"
						y1="5"
						y2="5"
						stroke="var(--line-faint)"
						vector-effect="non-scaling-stroke"
					/>
					{#each vals as v, i (i)}<line
							x1={sx(v)}
							x2={sx(v)}
							y1="2"
							y2="8"
							stroke={t.colour}
							stroke-width="1.6"
							vector-effect="non-scaling-stroke"
						/>{/each}
					<line
						x1={sx(one.obs)}
						x2={sx(one.obs)}
						y1="0"
						y2="10"
						stroke="var(--rose)"
						stroke-width="2.4"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
				<span class="strip-k ui">{vals.length < B ? '…' : `${k} of ${B} below`}</span>
			</div>
		{/each}
	</div>
	{#snippet caption()}
		A simulated 50-day window in four dimensions (first two coordinates shown) and one twin of each
		kind. Below: the H₁ landscape norm of the window (rose) among the norms of {B} twins of each kind,
		each row on its own scale. With heavy tails (small ν) the window typically sits at the bottom of its
		Gaussian twins and in the middle of its elliptical twins. Correlation alone pushes it below its permutation
		twins.
	{/snippet}
</Figure>

<h2>Many windows: is the test calibrated?</h2>
<p>
	One window proves nothing; a test is judged by how often it fires. Below, {NW} independent windows are
	drawn from the model you set above, which has no structure beyond its covariance and its tails. A calibrated
	twin should give ranks spread evenly over 0 to {B}, with about 5% of windows at each end.
</p>

<Figure n={2} wide>
	<div class="controls">
		<button class="btn btn-primary" onclick={runMany} disabled={running}>
			<Icon icon={PlayIcon} size={15} />{running ? 'Running…' : `Run ${NW} windows`}
		</button>
		<span class="ui faint">
			ν = {nuLabel(nu)}, ρ = {rho.toFixed(2)}; {NW * (3 * B + 1)} persistence computations
		</span>
	</div>
	<div class="progress"><i style:width="{100 * progress}%"></i></div>
	<div class="demo three">
		{#each twins as t (t.key)}
			<div>
				<p class="pane-title">{t.label} twins</p>
				{#if !ranks[t.key].length}<p class="empty ui faint">
						{running ? 'Computing…' : 'Press Run to draw the windows.'}
					</p>{/if}
				<Histogram
					values={ranks[t.key]}
					domain={[-0.5, B + 0.5]}
					bins={B + 1}
					discrete
					reference={ranks[t.key].length / (B + 1) || null}
					color={t.colour}
					xLabel="twins below the window"
					height={150}
					label={`Ranks against ${t.label} twins`}
				/>
				<div class="readouts">
					<div>
						<span>below all</span><b class:rose={share(ranks[t.key], 0) > 0.15}>
							{pct(share(ranks[t.key], 0))}
						</b>
					</div>
					<div><span>above all</span><b>{pct(share(ranks[t.key], B))}</b></div>
				</div>
			</div>
		{/each}
	</div>
	{#snippet caption()}
		Ranks of {NW} windows among {B} twins of each kind. Dashed: the count every bin would have if the
		test were calibrated. Under exchangeability "below all" and "above all" each happen 5% of the time.
		With ν = 4, Gaussian twins put far too many windows at the bottom, an artefact of the tails; elliptical
		twins do not. Set ν = ∞ and the Gaussian twins are calibrated too, while permutation twins still are
		not, because they destroy the correlation.
	{/snippet}
</Figure>

<Callout kind="paper" title="In the paper">
	<p>
		Study 1 runs exactly this test on ten real markets with {P.twins_per_window} twins per window. Against
		Gaussian twins, the norm falls below the 5th percentile in {pct1(Math.min(...gBelow))} to {pct1(
			Math.max(...gBelow)
		)} of windows, where 5% is expected; elliptical twins remove that excess in {ellipOk} of the ten.
		The elliptical test is itself slightly biased towards "below" in nine or ten dimensions; calibrated
		against simulated windows that really are elliptical, the norm matches them in {ellipCal} of the ten.
		The departures that remain are shortfalls, fewer loops than the twins, never a surplus that a crash
		signal would need. See <a href={resolve('/markets')}>Study 1</a>.
	</p>
</Callout>

<Callout kind="key" title="What to take away">
	<p>
		A test of "topology beyond X" needs twins that keep X and only X. Permutation twins report a
		difference whenever assets are correlated; Gaussian twins report one whenever returns are
		heavy-tailed. Neither is a topological finding.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		With B = 100 twins, what is the probability under the null that the observed statistic is above
		at least 96 of them?
	</summary>
	<p>The count is uniform on 0, …, 100, so the probability of 96 or more is 5/101 ≈ 4.95%.</p>
</details>
<details class="check">
	<summary>
		Why would time-shuffling the days of a window be no null at all for Study 1's clouds?
	</summary>
	<p>
		The cloud is the set of days; shuffling their order gives the same set of points and the same
		diagram. A null has to change the cloud. (For delay embeddings, where order matters,
		time-shuffling is a valid null.)
	</p>
</details>
<details class="check">
	<summary>
		A window's norm is above 99 of its 100 Gaussian twins. Is that evidence of loops beyond the
		covariance?
	</summary>
	<p>
		Not by itself: the Gaussian twin also differs from the window in its tails. Compare with
		elliptical twins, which share the tails. If the window is still above them, something other than
		covariance and tails is at work.
	</p>
</details>

<style>
	.demo.four {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.8rem;
	}
	.strips {
		display: grid;
		gap: 0.35rem;
	}
	.strip {
		display: grid;
		grid-template-columns: 6.5rem minmax(0, 1fr) 7.5rem;
		align-items: center;
		gap: 0.7rem;
	}
	.strip-label {
		font-size: 0.75rem;
		color: var(--ink-dim);
	}
	.strip-svg {
		width: 100%;
		height: 18px;
	}
	.strip-k {
		font-size: 0.75rem;
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.empty {
		font-size: 0.75rem;
		margin: 0;
		height: 0;
		position: relative;
		top: 3rem;
		text-align: center;
	}
	button:disabled {
		opacity: 0.6;
		cursor: progress;
	}
	@media (max-width: 640px) {
		.demo.four {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.strip {
			grid-template-columns: 5rem minmax(0, 1fr) 6rem;
		}
	}
</style>
