<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { MarketsIcon } from '#lib/icons.js';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import TimeChart from '#lib/components/TimeChart.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import PersistenceDiagram from '#lib/components/PersistenceDiagram.svelte';
	import M from '#lib/components/M.svelte';
	import { theme, alpha } from '#lib/theme.svelte.js';
	import {
		rips,
		landscapeNorm,
		mean,
		covariance,
		sampleGaussian,
		normaliseScale,
		whiten,
		pca,
		type Pair
	} from '#lib/tda/index.js';
	import R from '../../../results/markets.json';
	import P from '../../../results/markets_panel.json';
	import TC from '../../../results/markets_twin_calibration.json';

	interface MarketData {
		tickers: string[];
		dates: string[];
		returns: number[][];
		spx: number[];
		window: number;
		series: Record<string, number[]> & { date: string[] };
		events: Record<string, string>;
	}

	let data = $state.raw<MarketData | null>(null);
	let failed = $state(false);
	onMount(async () => {
		try {
			const r = await fetch(asset('data/markets.json'));
			data = (await r.json()) as MarketData;
			jumpTo('2008-09-12');
		} catch {
			failed = true;
		}
	});

	// ---- navigation -----------------------------------------------------------
	const ranges: Record<string, [string, string]> = {
		'1992–2026': ['1992-01-01', '2026-12-31'],
		'Dot-com': ['1998-01-01', '2003-06-30'],
		Lehman: ['2006-06-01', '2010-06-30'],
		COVID: ['2019-06-01', '2021-06-30'],
		'2022–26': ['2021-06-01', '2026-12-31']
	};
	let rangeName = $state('Lehman');
	const sdates = $derived(data?.series.date ?? []);
	const idxOf = (arr: string[], d: string) => {
		let a = 0,
			b = arr.length - 1;
		while (a < b) {
			const c = (a + b) >> 1;
			if (arr[c] < d) a = c + 1;
			else b = c;
		}
		return a;
	};
	const sRange = $derived<[number, number] | null>(
		data
			? [
					idxOf(sdates, ranges[rangeName][0]),
					Math.min(sdates.length - 1, idxOf(sdates, ranges[rangeName][1]))
				]
			: null
	);
	const pRange = $derived<[number, number] | null>(
		data
			? [
					idxOf(data.dates, ranges[rangeName][0]),
					Math.min(data.dates.length - 1, idxOf(data.dates, ranges[rangeName][1]))
				]
			: null
	);

	let cursor = $state(0); // index into series dates
	let active = $state(0); // throttled copy used for the heavy computation
	let raf = 0;
	function setCursor(i: number) {
		cursor = i;
		if (!raf)
			raf = requestAnimationFrame(() => {
				raf = 0;
				active = cursor;
			});
	}
	function jumpTo(d: string) {
		if (!data) return;
		const i = idxOf(data.series.date, d);
		cursor = active = i;
	}
	const pCursor = $derived(data && sdates.length ? idxOf(data.dates, sdates[cursor]) : -1);

	// ---- the window at the cursor ----------------------------------------------
	type Mode = 'raw' | 'scale' | 'white';
	let mode = $state<Mode>('raw');
	const modeLabel: Record<Mode, string> = {
		raw: 'Raw returns',
		scale: 'Scale removed',
		white: 'Whitened'
	};
	const transform = (X: number[][], m: Mode) =>
		m === 'raw' ? X : m === 'scale' ? normaliseScale(X) : whiten(X);
	const K = 24;

	const win = $derived.by(() => {
		if (!data || !sdates.length) return null;
		const end = idxOf(data.dates, sdates[active]);
		const w = data.window;
		const X = data.returns.slice(end - w + 1, end + 1).map((r) => r.map((v) => v / 1e4));
		const mu = mean(X);
		const C = covariance(X);
		const Xm = transform(X, mode);
		const obs = rips(Xm);
		const twins: { L1: number; h1: Pair[] }[] = [];
		for (let k = 0; k < K; k++) {
			const T = transform(sampleGaussian(mu, C, w, 1000 + active * 7 + k), mode);
			const d = rips(T).h1;
			twins.push({ L1: landscapeNorm(d, 1), h1: d });
		}
		const L1 = landscapeNorm(obs.h1, 1);
		const tw = twins.map((t) => t.L1).sort((a, b) => a - b);
		const pctl = twins.filter((t) => t.L1 < L1).length / K;
		const proj = pca(Xm, 2).Y;
		const trace = C.reduce((s, row, i) => s + row[i], 0);
		const offs = C.flatMap((row, i) =>
			row.filter((_, j) => j > i).map((v, j) => v / Math.sqrt(row[i] * C[j + i + 1][j + i + 1]))
		);
		return {
			X: Xm,
			proj,
			obs,
			L1,
			twinMed: tw[Math.floor(K / 2)],
			twinLo: tw[Math.floor(0.05 * K)],
			twinHi: tw[Math.ceil(0.95 * K) - 1],
			pctl,
			ghost: twins.slice(0, 3).flatMap((t) => t.h1),
			vol: Math.sqrt(trace / 4) * Math.sqrt(252),
			corr: offs.reduce((a, b) => a + b, 0) / offs.length,
			ms: obs.stats.ms
		};
	});
	const ageColours = $derived(
		win
			? win.proj.map((_, i) =>
					alpha(
						theme.palette['cloud-point'] || '#f4d79c',
						+(0.18 + (0.82 * i) / (win.proj.length - 1)).toFixed(2)
					)
				)
			: []
	);
	const dmax = $derived(
		win
			? Math.max(
					...win.obs.h1.map((p) => p.death),
					...win.ghost.map((p) => p.death),
					...win.obs.h0.filter((p) => Number.isFinite(p.death)).map((p) => p.death)
				) * 1.08
			: 1
	);

	// ---- chart series -------------------------------------------------------
	const chartSeries = $derived.by(() => {
		if (!data) return null;
		const s = data.series;
		return {
			spx: [{ values: data.spx, color: 'var(--ink)', label: 'S&P 500 (log scale)', width: 1.1 }],
			l1: [
				{
					values: s.gauss_mean,
					color: 'var(--gold)',
					label: 'expected under the Gaussian twin',
					width: 1.1,
					dash: '4 3'
				},
				{
					values: s.L1,
					color: 'var(--rose)',
					label: 'H₁ landscape norm ‖λ‖₁ (observed)',
					width: 1.1
				}
			],
			band: {
				lo: s.gauss_q05,
				hi: s.gauss_q95,
				color: 'var(--gold-soft)',
				label: '5–95% Gaussian-twin band'
			},
			pctl: [
				{
					values: s.gauss_pctl,
					color: 'var(--teal)',
					label: 'percentile of the observed norm among Gaussian twins',
					width: 1
				},
				{
					values: s.gauss_pctl.map(() => 0.95),
					color: 'var(--ink-ghost)',
					label: '95%',
					width: 0.8,
					dash: '2 3'
				}
			],
			vol: [
				{
					values: s.rv.map((v) => Math.sqrt((v / 4) * 252) * 100),
					color: 'var(--blue)',
					label: 'realised volatility in the window, average of the four indices, % a year',
					width: 1.1
				},
				{ values: s.vix, color: 'var(--violet)', label: 'VIX', width: 1, opacity: 0.8 }
			]
		};
	});

	// ---- headline numbers -------------------------------------------------------
	const ev = R.explained_variance.smooth_20;
	const gn = R.gaussian_null;
	const pn = R.permutation_null;
	const kendallL1 = R.kendall.filter((k) => k.series === 'L1 norm');
	const placebo = R.placebo_tau_quantiles['L1 norm'].var; // quantiles 50%, 90%, 95%
	const leh = (series: string) =>
		R.kendall.find((k) => k.series === series && k.event === 'Lehman (GK)')!;
	const dd = R.oos_drawdown.dd5_h20 as unknown as Record<
		string,
		{ auc: number; delta_vs_base?: number; ci95?: number[] }
	>;
	const vol = R.oos_volatility as unknown as Record<
		string,
		{
			mse: number;
			oos_r2_vs_HAR?: number;
			dm_vs_HAR?: number[];
			'oos_r2_vs_HAR+VIX'?: number;
			'dm_vs_HAR+VIX'?: number[];
		}
	>;
	const pct = (v: number, d = 0) => (100 * v).toFixed(d) + '%';

	// ---- ten universes, three twins (results/markets_panel.json) ----------------
	type Cal = { above: number; below: number; above_ci: number[]; below_ci: number[] };
	const NOM = 5 / 101;
	const panel = Object.values(P.universes).map((u) => {
		const c = u.calibration as unknown as Record<string, Cal>;
		return {
			label: u.label,
			m: u.dim,
			windows: u.twin_windows,
			gauss: c.norm_gauss,
			ellip: c.norm_ellip,
			kurt: u.tails.median_kurtosis_ratio,
			gain: u.forecasts.volatility.oos_r2_gain,
			dm: u.forecasts.volatility.dm[1]
		};
	});
	const off = (lo: number, hi: number) => NOM < lo || NOM > hi; // nominal outside the 95% interval
	const calibrated = panel.filter(
		(u) =>
			!off(u.ellip.above_ci[0], u.ellip.above_ci[1]) &&
			!off(u.ellip.below_ci[0], u.ellip.below_ci[1])
	).length;
	const gaussBelow = panel.map((u) => u.gauss.below);
	// the elliptical-twin test calibrated against truly elliptical windows (markets_twin_calibration.py)
	const departs = [...new Set([...TC.departs_below, ...TC.departs_above])];
	const consistentEllip = Object.keys(TC.universes).length - departs.length;
	const departLabels = departs
		.map((k) => TC.universes[k as keyof typeof TC.universes].label)
		.join('; ');
	const evp = P.events_pooled;
</script>

<svelte:head>
	<title>Markets · phifa</title>
	<meta
		name="description"
		content="Do persistence landscapes of equity returns warn of crashes? A replication of Gidea and Katz with Gaussian null models, computed live in the browser."
	/>
</svelte:head>

<section class="plate head">
	<p class="eyebrow"><Icon icon={MarketsIcon} size={15} />Study 1 · Equity markets</p>
	<h1>Is there a topological crash signal?</h1>
	<p class="lede">
		Gidea and Katz turned 50-day windows of four US index returns into point clouds and found that
		the L<sup>1</sup> norm of their persistence landscapes rose in the run-up to the dot-com and Lehman
		crashes. The idea launched a literature. We rebuilt it on 1992–2026 data and asked a narrower question:
		is there anything in the topology that a Gaussian cloud with the same covariance would not also produce?
	</p>
</section>

<section class="plate verdict panel">
	<div>
		<span class="stat">{pct(gn.share_above_95, 1)}</span>
		<span class="stat-label">
			of {R.n_windows.toLocaleString()} windows exceed the 95th percentile of their Gaussian twin (5%
			expected by chance)
		</span>
	</div>
	<div>
		<span class="stat">{ev.r2_on_log_gauss_expected.toFixed(2)}</span>
		<span class="stat-label">
			R² of the (smoothed, log) norm on its Gaussian expectation, against {ev.r2_on_log_rv.toFixed(
				2
			)} on realised volatility
		</span>
	</div>
	<div>
		<span class="stat">
			{(vol['HAR+VIX+L1']['oos_r2_vs_HAR+VIX'] ?? 0) >= 0 ? '+' : ''}{pct(
				vol['HAR+VIX+L1']['oos_r2_vs_HAR+VIX'] ?? 0,
				1
			)}
		</span>
		<span class="stat-label">
			out-of-sample gain from adding the norm to a HAR + VIX volatility forecast
		</span>
	</div>
</section>

{#if failed}
	<p class="plate faint">The market data could not be loaded.</p>
{:else if !data || !chartSeries || !win}
	<p class="plate faint ui">Loading 35 years of daily returns…</p>
{:else}
	<section class="wide explorer">
		<div class="toolbar ui">
			<div class="seg">
				{#each Object.keys(ranges) as r (r)}
					<button class="btn" aria-pressed={rangeName === r} onclick={() => (rangeName = r)}>
						{r}
					</button>
				{/each}
			</div>
			<div class="seg">
				{#each Object.entries(data.events) as [name, d] (name)}
					{#if name.includes('GK')}
						<button class="btn" onclick={() => jumpTo(d)}>{name.replace(' (GK)', '')}</button>
					{/if}
				{/each}
			</div>
			<span class="faint">Drag across any chart to move the window.</span>
		</div>

		<div class="charts panel">
			<TimeChart
				dates={data.dates}
				series={chartSeries.spx}
				log
				events={data.events}
				cursor={pCursor}
				range={pRange}
				height={130}
				ylabel="S&P 500"
				oncursor={(i) => setCursor(idxOf(sdates, data!.dates[i]))}
			/>
			<TimeChart
				dates={sdates}
				series={chartSeries.l1}
				band={chartSeries.band}
				log
				events={data.events}
				{cursor}
				range={sRange}
				height={190}
				ylabel="‖λ‖₁"
				oncursor={setCursor}
			/>
			<TimeChart
				dates={sdates}
				series={chartSeries.pctl}
				events={data.events}
				{cursor}
				range={sRange}
				height={110}
				ylabel="null pctl"
				oncursor={setCursor}
			/>
			<TimeChart
				dates={sdates}
				series={chartSeries.vol}
				log
				events={data.events}
				{cursor}
				range={sRange}
				height={130}
				ylabel="vol %"
				oncursor={setCursor}
			/>
		</div>

		<div class="window panel">
			<div class="w-head">
				<div>
					<p class="eyebrow small">The {data.window}-day window ending</p>
					<p class="date">{sdates[cursor]}</p>
				</div>
				<div class="seg ui">
					{#each Object.entries(modeLabel) as [k, label] (k)}
						<button class="btn" aria-pressed={mode === k} onclick={() => (mode = k as Mode)}>
							{label}
						</button>
					{/each}
				</div>
			</div>
			<div class="w-body">
				<figure>
					<PointCloud
						points={win.proj}
						eps={0}
						showBalls={false}
						showSimplices={false}
						colors={ageColours}
						width={280}
						height={280}
						label="Principal-component view of the window"
					/>
					<figcaption class="figure-caption">
						The window's {data.window} days as points in 4-D (one coordinate per index), seen through
						their first two principal components. Brighter points are more recent.
					</figcaption>
				</figure>
				<figure>
					<PersistenceDiagram
						h0={win.obs.h0}
						h1={win.obs.h1}
						ghost={win.ghost}
						max={dmax}
						size={280}
						title="Persistence diagram of the window"
					/>
					<figcaption class="figure-caption">
						Rose: H₁ of the real window, computed now in {win.ms.toFixed(0)} ms. Hollow: H₁ of three Gaussian
						twins with the same mean and covariance.
					</figcaption>
				</figure>
				<div class="w-stats ui">
					<div class="kv"><span>‖λ‖₁ observed</span><b>{win.L1.toExponential(2)}</b></div>
					<div class="kv">
						<span>median of {K} Gaussian twins</span><b>{win.twinMed.toExponential(2)}</b>
					</div>
					<div class="kv">
						<span>twins 5–95%</span><b>
							{win.twinLo.toExponential(1)} – {win.twinHi.toExponential(1)}
						</b>
					</div>
					<div class="kv">
						<span>percentile among twins</span><b class:hot={win.pctl >= 0.95}>{pct(win.pctl)}</b>
					</div>
					<hr />
					<div class="kv"><span>volatility (annualised)</span><b>{pct(win.vol, 1)}</b></div>
					<div class="kv"><span>mean pairwise correlation</span><b>{win.corr.toFixed(2)}</b></div>
					<p class="faint note">
						{#if mode === 'raw'}
							In raw units the norm tracks volatility: in a calm window it is tiny, in a crisis
							window it is large, and the twins move with it.
						{:else if mode === 'scale'}
							Dividing by the overall scale removes the volatility effect; what remains depends
							mostly on how correlated the four indices are.
						{:else}
							After whitening, the cloud has identity covariance. The real window and its twins are
							then hard to tell apart.
						{/if}
					</p>
				</div>
			</div>
		</div>
	</section>
{/if}

<section class="prose">
	<h2>What we did</h2>
	<p>
		For each trading day from March 1992 to November 2026 we took the previous 50 daily log returns
		of the S&P 500, Dow Jones Industrial Average, NASDAQ Composite and Russell 2000, a cloud of 50
		points in four dimensions, and computed the Vietoris–Rips persistence diagram and the L<sup>
			1
		</sup>
		norm of its H₁ landscape, as Gidea and Katz did. For every window we then drew 40
		<em>Gaussian twins</em>: clouds of 50 independent draws from a normal distribution with the
		window's own mean and covariance. A twin has the same scale and correlation as the real window
		and nothing else. If the topology carried information beyond the second moments, the real norm
		would sit outside the twins' range more often than one time in twenty.
	</p>
	<p>
		It does not. Only {pct(gn.share_above_95, 1)} of windows lie above their twin's 95th percentile and
		{pct(gn.share_below_05, 1)} below the 5th; the real norm is, if anything, slightly smaller than a
		Gaussian cloud's, as fat tails would predict (a few far points and a dense core make fewer mid-sized
		loops). A second null that shuffles each index independently, which keeps the marginal distributions
		but destroys the correlation, puts the real norm below the 5th percentile in
		{pct(pn.share_below_05)} of windows: correlation, not shape, is what separates the real cloud from
		independent noise.
	</p>
	<p>
		The scaling identity of <a href={`${resolve('/tutorial')}/landscapes/`}>tutorial chapter 5</a>
		explains why. The norm is a sum of squared bar lengths, so it grows with the square of the
		cloud's spread, and falls as correlation squeezes the cloud towards a line. A regression of the
		log norm on log realised variance and mean correlation gives slopes of {R.explained_variance.ols_logL1_on_logrv_corr.coef.log_rv.toFixed(
			2
		)} and {R.explained_variance.ols_logL1_on_logrv_corr.coef.mean_corr.toFixed(1)}
		(t = {R.explained_variance.ols_logL1_on_logrv_corr.t.log_rv.toFixed(1)} and {R.explained_variance.ols_logL1_on_logrv_corr.t.mean_corr.toFixed(
			1
		)}).
	</p>

	<h2>The pre-crash trend</h2>
	<p>
		Gidea and Katz measured the trend of the norm's rolling variance (and of its low-frequency
		power) over the 250 trading days before an event with Kendall's τ. We repeat the test for their
		two events and for every later S&P 500 drawdown of 15% or more (seven episodes since 1998), and
		compare each τ with the distribution of τ over all 250-day stretches in the sample (the
		placebo). The placebo matters: τ is above {placebo[1].toFixed(2)}
		in one stretch in ten, because any series with slow swings in volatility trends somewhere. The Lehman
		trend survives it (τ = {leh('L1 norm').tau_var.toFixed(2)}, placebo p = {leh(
			'L1 norm'
		).p_var.toFixed(2)}), but the norm expected under the Gaussian twin trends just as strongly (τ = {leh(
			'Gaussian-expected L1'
		).tau_var.toFixed(2)}), and so does realised variance itself (τ = {leh(
			'Realised variance'
		).tau_var.toFixed(2)}). With the norm series used as it is, the dot-com trend does not appear.
		Under the detrending protocol of Gidea and Katz both trends replicate, but trends that strong are
		then common at ordinary dates, and none of them is unusual against its placebo; nor is a trend
		before any other drawdown.
	</p>
</section>

<section class="plate">
	<table class="data">
		<thead>
			<tr>
				<th>Event (250 days before)</th><th class="num">τ, rolling variance</th><th class="num">
					placebo p
				</th><th class="num">τ, spectral power</th><th class="num">placebo p</th>
			</tr>
		</thead>
		<tbody>
			{#each kendallL1 as k (k.event)}
				<tr>
					<td>{k.event.replace(' (GK)', ', Gidea–Katz')}</td>
					<td class="num">{k.tau_var.toFixed(2)}</td>
					<td class="num" class:hot={k.p_var < 0.05}>{k.p_var.toFixed(2)}</td>
					<td class="num">{k.tau_psd.toFixed(2)}</td>
					<td class="num" class:hot={k.p_psd < 0.05}>{k.p_psd.toFixed(2)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="figure-caption">
		Placebo p: share of all 250-day stretches with a τ at least as large. Placebo quantiles of τ for
		the rolling variance: median {placebo[0].toFixed(2)}, 90% {placebo[1].toFixed(2)}, 95% {placebo[2].toFixed(
			2
		)}. Full robustness tables (windows of 30 and 100 days, L<sup>2</sup> norms) are in the paper.
	</p>
</section>

<section class="prose">
	<h2>Ten markets, three kinds of twin</h2>
	<p>
		A Gaussian twin keeps a window's covariance but not its tails, and return windows have heavy
		tails. Heavy tails make a dense core and a few far points, which form fewer loops, so against
		Gaussian twins a real window looks as if it had <em>missing</em> topology. To separate the two
		we repeated the test in ten universes (index blocks for the US, Europe, Asia-Pacific and the
		Americas, US sector funds, ten large US stocks, a cross-asset block, four cryptocurrencies, and
		delay embeddings of the S&P 500 and of Bitcoin), every fifth window, with {P.twins_per_window} twins
		of three kinds: Gaussian; Gaussian with the window's covariance reproduced exactly; and
		<em>elliptical</em>, where each whitened return keeps its length and gets a random direction, so
		that the twin keeps the window's covariance and its tails and nothing else.
	</p>
	<p>
		Against Gaussian twins the norm falls below the 5th percentile in {pct(Math.min(...gaussBelow))} to
		{pct(Math.max(...gaussBelow))} of windows. Against elliptical twins that excess disappears in six
		universes, and in {calibrated} of them both tails are within sampling error of the nominal 4.95%.
		The elliptical-twin test is not exact, though: the twins are drawn from the window's own covariance
		and radii, and in nine or ten dimensions with heavy tails that alone pushes a window below its twins.
		Calibrated against simulated windows that really are elliptical, the norm matches its twins in
		{consistentEllip} universes. Where it departs ({departLabels}), it departs <em>downwards</em>: fewer
		loops than a cloud with the same covariance and tails, which is the opposite of a crash signal. Before {evp.events} drawdowns of 20%
		or more across the ten universes, the norm's pre-crash trend has a placebo p below 0.1 {evp[
			'norm_p_below_0.1'
		]}
		times, where {(0.1 * evp.events).toFixed(1)} would be expected by chance.
	</p>
</section>

<section class="plate">
	<table class="data">
		<thead>
			<tr>
				<th>Universe</th>
				<th class="num">m</th>
				<th class="num">windows</th>
				<th class="num">Gaussian twins: above / below</th>
				<th class="num">elliptical twins: above / below</th>
				<th class="num">kurtosis ratio</th>
				<th class="num">volatility R² gain (p)</th>
			</tr>
		</thead>
		<tbody>
			{#each panel as u (u.label)}
				<tr>
					<td>{u.label}</td>
					<td class="num">{u.m}</td>
					<td class="num">{u.windows.toLocaleString()}</td>
					<td class="num">
						<span class:hot={off(u.gauss.above_ci[0], u.gauss.above_ci[1])}>
							{pct(u.gauss.above, 1)}
						</span>
						/
						<span class:hot={off(u.gauss.below_ci[0], u.gauss.below_ci[1])}>
							{pct(u.gauss.below, 1)}
						</span>
					</td>
					<td class="num">
						<span class:hot={off(u.ellip.above_ci[0], u.ellip.above_ci[1])}>
							{pct(u.ellip.above, 1)}
						</span>
						/
						<span class:hot={off(u.ellip.below_ci[0], u.ellip.below_ci[1])}>
							{pct(u.ellip.below, 1)}
						</span>
					</td>
					<td class="num">{u.kurt.toFixed(2)}</td>
					<td class="num">
						{u.gain >= 0 ? '+' : '−'}{pct(Math.abs(u.gain), 1)} ({u.dm.toFixed(2)})
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="figure-caption">
		Share of windows whose norm lies above the 95th or below the 5th percentile of its twins (4.95%
		each if the twin were the right null); highlighted where the 95% block-bootstrap interval
		excludes 4.95%. Kurtosis ratio: median Mardia kurtosis of the windows relative to a Gaussian
		cloud. Last column: out-of-sample gain from adding the norm to a HAR volatility model of the
		equal-weighted portfolio (we use implied volatility only for the US), with the Diebold–Mariano
		p-value.
	</p>
</section>

<section class="prose">
	<h2>Does it forecast anything?</h2>
	<p>
		The decisive test is out of sample. With an expanding window and a gap equal to the forecast
		horizon, we predicted a drawdown of 5% or more in the next 20 trading days. Realised volatility
		alone gives an AUC of {dd['RV'].auc.toFixed(3)}; a model with VIX, mean correlation and the
		leading-eigenvalue share gives {dd['base'].auc.toFixed(3)}, and adding the landscape norm to it
		gives
		{dd['base+norm'].auc.toFixed(3)} (difference {dd['base+norm'].delta_vs_base?.toFixed(3)}, 95%
		interval
		{dd['base+norm'].ci95?.[0].toFixed(3)} to {dd['base+norm'].ci95?.[1].toFixed(3)}). For
		one-month-ahead realised volatility, a HAR model with VIX is not improved by the norm
		(out-of-sample R² change {pct(vol['HAR+VIX+L1']['oos_r2_vs_HAR+VIX'] ?? 0, 2)}, Diebold–Mariano
		p = {(vol['HAR+VIX+L1']['dm_vs_HAR+VIX']?.[1] ?? 1).toFixed(2)}).
	</p>
	<p>
		The honest summary is that the landscape norm of a return window is a nonlinear, noisy
		volatility and correlation index. That is not nothing: it is a reason the original finding
		replicates where it does. But a claim that topology "sees" a crash coming has to beat a twin
		with the same covariance and tails, and on this evidence it does not.
	</p>
	<M
		display
		tex={String.raw`\log\|\lambda\|_1 \approx \alpha + \beta\,\log \mathrm{RV} + \gamma\,\bar\rho,\qquad \hat\beta=${R.explained_variance.ols_logL1_on_logrv_corr.coef.log_rv.toFixed(2)},\ \hat\gamma=${R.explained_variance.ols_logL1_on_logrv_corr.coef.mean_corr.toFixed(1)}`}
	/>
</section>

<style>
	.head {
		padding-top: 3.5rem;
	}
	.verdict {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1.5rem;
		padding: 1.4rem 1.6rem;
		margin: 1.5rem auto 2rem;
	}
	.verdict > div {
		display: grid;
		gap: 0.4rem;
		align-content: start;
	}
	.verdict .stat-label {
		text-transform: none;
		letter-spacing: 0.01em;
		font-size: 0.78rem;
		line-height: 1.45;
	}
	.explorer {
		display: grid;
		gap: 1rem;
	}
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem;
		align-items: center;
		font-size: 0.78rem;
	}
	.seg {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.charts {
		padding: 1rem 1rem 0.6rem;
		display: grid;
		gap: 0.4rem;
	}
	.window {
		padding: 1.2rem;
	}
	.w-head {
		display: flex;
		justify-content: space-between;
		align-items: end;
		flex-wrap: wrap;
		gap: 1rem;
		margin-bottom: 0.8rem;
	}
	.date {
		font-family: var(--font-elegant);
		font-size: 1.8rem;
		color: var(--gold-bright);
		margin: 0;
		line-height: 1;
	}
	.small {
		font-size: 0.66rem;
		margin-bottom: 0.2rem;
	}
	.w-body {
		display: grid;
		grid-template-columns: 280px 280px 1fr;
		gap: 1.5rem;
		align-items: start;
	}
	figure {
		margin: 0;
	}
	.w-stats {
		display: grid;
		gap: 0.35rem;
		font-size: 0.82rem;
	}
	.kv {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		border-bottom: 1px solid var(--line-faint);
		padding-bottom: 0.25rem;
	}
	.kv span {
		color: var(--ink-dim);
	}
	.kv b {
		font-weight: 500;
		color: var(--ink-bright);
		font-variant-numeric: tabular-nums;
	}
	.hot {
		color: var(--rose) !important;
	}
	.w-stats hr {
		margin: 0.5rem 0;
	}
	.note {
		font-size: 0.78rem;
		line-height: 1.5;
		margin-top: 0.5rem;
	}
	@media (max-width: 1000px) {
		.w-body {
			grid-template-columns: 1fr 1fr;
		}
		.w-stats {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 700px) {
		.verdict,
		.w-body {
			grid-template-columns: 1fr;
		}
	}
</style>
