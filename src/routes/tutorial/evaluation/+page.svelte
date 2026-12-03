<script lang="ts">
	import Slider from '#lib/components/Slider.svelte';
	import { resolve } from '$app/paths';
	import M from '#lib/components/M.svelte';
	import LinePlot from '#lib/components/tutorial/LinePlot.svelte';
	import Histogram from '#lib/components/tutorial/Histogram.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { ShuffleIcon } from '#lib/icons.js';
	import { rng, gaussian } from '#lib/tda/index.js';
	import { rocCurve, prCurve, auc, kendallTime, kendallTimeRolling } from '#lib/tutorial/sim.js';

	// ---- AUC and AP ---------------------------------------------------------------------------
	let sep = $state(1.5);
	let rateIdx = $state(3);
	const rates = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5];
	const base = $derived(rates[rateIdx]);
	const N = 4000;
	const draws = (() => {
		const u = rng(17);
		return Array.from({ length: N }, () => [u(), gaussian(u)]);
	})();
	const y = $derived(draws.map(([a]): number => (a < base ? 1 : 0)));
	const score = $derived(draws.map(([, z], i) => z + (y[i] ? sep : 0)));
	const thin = <T,>(a: T[], k: number) => a.filter((_, i) => i % k === 0 || i === a.length - 1);
	const roc = $derived(thin(rocCurve(score, y), 8));
	const pr = $derived(prCurve(score, y));
	const A = $derived(auc(score, y));

	// ---- placebo calibration ------------------------------------------------------------------
	const T = 2000;
	const L = 250;
	let phiIdx = $state(3);
	const phis = [0, 0.9, 0.98, 0.995, 0.999];
	let seed = $state(2);
	const phi = $derived(phis[phiIdx]);
	const series = $derived.by(() => {
		const u = rng(1000 + seed);
		const x = new Float64Array(T);
		x[0] = gaussian(u);
		for (let t = 1; t < T; t++) x[t] = phi * x[t - 1] + Math.sqrt(1 - phi * phi) * gaussian(u);
		return x;
	});
	// every 250-day window ending at L, L + 5, …, T (updated as the window slides: a few ms)
	const placebo = $derived(kendallTimeRolling(series, L, 5));
	let event = $state(1500);
	const tauEvent = $derived(kendallTime(series, event - L, event));
	const pPlacebo = $derived(placebo.filter((t) => t >= tauEvent).length / placebo.length);
	const share = (th: number) => placebo.filter((t) => t >= th).length / placebo.length;
	const seriesPts = $derived(
		Array.from(series, (v, t) => [t, v] as [number, number]).filter((_, t) => t % 4 === 0)
	);
	const windowPts = $derived(
		Array.from(
			series.slice(event - L, event),
			(v, k) => [event - L + k, v] as [number, number]
		).filter((_, k) => k % 2 === 0)
	);

	// ---- expanding windows schematic --------------------------------------------------------
	const years = [2000, 2001, 2002, 2003, 2004, 2005];
	// the schema is laid out at its measured width: on a phone the blocks shrink, the text does not
	let schW = $state(0);
	const SW = $derived(schW > 0 ? schW : 640);
	const schNarrow = $derived(SW < 520);
	const sx0 = $derived(schNarrow ? 44 : 80);
	const su = $derived(Math.min(62, (SW - 8 - sx0) / (1 + years.length - 1 + 150 / 62)));
	const sGap = $derived(su * (14 / 62));
</script>

<svelte:head>
	<title>Honest evaluation · Tutorial · phifa</title>
</svelte:head>

<p>
	A topological feature earns its place only if it improves a prediction that someone could have
	made at the time, compared with a model that already uses the obvious information. This chapter
	collects the tools the paper uses to make that comparison fair.
</p>

<h2>AUC and average precision</h2>
<p>
	A model that ranks firms, days or transactions by risk is judged by how well its ranking separates
	cases from non-cases. Two summaries are standard.
</p>

<Thm label="Definition" name="AUC and AP">
	<p>
		The <em>AUC</em>, the area under the ROC curve, is the probability that a randomly chosen case
		is ranked above a randomly chosen non-case; 0.5 is chance. The <em>average precision</em> is the
		mean, over the cases, of the precision at the rank where each case is found, which approximates
		the area under the precision–recall curve; for a random ranking it equals the base rate <M
			tex={String.raw`\pi`}
		/>.
	</p>
</Thm>

<Figure n={1} wide>
	<div class="controls">
		<label class="control">
			Separation of cases <span class="val">{sep.toFixed(2)} sd</span>
			<Slider min={0} max={3} step={0.05} bind:value={sep} />
		</label>
		<label class="control">
			Base rate π <span class="val">{(100 * base).toFixed(1)}%</span>
			<Slider min={0} max={rates.length - 1} step={1} bind:value={rateIdx} />
		</label>
	</div>
	<div class="demo">
		<div>
			<p class="pane-title">ROC curve</p>
			<LinePlot
				series={[{ pts: roc, color: 'var(--teal)', fill: 'var(--teal-soft)', width: 2 }]}
				xDomain={[0, 1]}
				yDomain={[0, 1]}
				diag
				xLabel="false-positive rate"
				yLabel="true-positive rate"
				height={250}
				label="ROC curve"
			/>
		</div>
		<div>
			<p class="pane-title">Precision–recall curve</p>
			<LinePlot
				series={[
					{
						pts: thin(pr.curve, 8),
						color: 'var(--gold-bright)',
						fill: 'var(--gold-soft)',
						width: 2
					}
				]}
				xDomain={[0, 1]}
				yDomain={[0, 1]}
				hline={base}
				xLabel="recall"
				yLabel="precision"
				height={250}
				label="Precision–recall curve"
			/>
		</div>
	</div>
	<div class="readouts">
		<div><span>cases among {N}</span><b>{y.reduce((a, v) => a + v, 0)}</b></div>
		<div><span>AUC</span><b class="teal">{A.toFixed(3)}</b></div>
		<div><span>average precision</span><b class="gold">{pr.ap.toFixed(3)}</b></div>
		<div><span>AP of a random ranking</span><b>{base.toFixed(3)}</b></div>
	</div>
	{#snippet caption()}
		Scores are normal, with cases shifted up by the separation. Move the base rate: the ROC curve
		and the AUC hardly change, while precision collapses as cases become rare. The dashed line in
		the right panel is the base rate, the precision of a random ranking.
	{/snippet}
</Figure>

<p>
	Both matter. AUC compares models on the same data regardless of how rare the cases are; average
	precision says how useful the top of the ranking is to someone who must act on it, and it falls
	with the base rate. This is why Study 4 reports the test base rate next to every average
	precision, and why it reports the periods before and after the market shutdown separately: the
	base rate changes between them.
</p>

<h2>Keep the future out of the past</h2>
<p>
	For data in time, a random train–test split lets a model learn from the future. The paper uses
	expanding windows: to predict a year, fit on everything before it, and leave a gap as long as the
	prediction horizon, so that no training label overlaps the test period.
</p>

<Figure n={2}>
	<div class="schema-wrap" bind:clientWidth={schW}>
		<svg
			viewBox="0 0 {SW} 190"
			width={SW}
			height="190"
			class="schema"
			role="img"
			aria-label="Expanding-window evaluation with a gap"
		>
			{#each years as yr, k (yr)}
				{@const yTop = 14 + k * 27}
				{@const testX = sx0 + su * (150 / 62) + k * su}
				<text x="8" y={yTop + 13} class="lab">{schNarrow ? yr : `test ${yr}`}</text>
				<rect
					x={sx0}
					y={yTop}
					width={testX - sx0 - sGap}
					height="17"
					rx="3"
					fill="var(--teal-soft)"
					stroke="var(--teal)"
					stroke-width="0.8"
				/>
				<rect
					x={testX - sGap}
					y={yTop}
					width={sGap}
					height="17"
					fill="var(--bg-2)"
					stroke="var(--line)"
					stroke-width="0.6"
					stroke-dasharray="2 2"
				/>
				<rect
					x={testX}
					y={yTop}
					width={su}
					height="17"
					rx="3"
					fill="var(--gold-soft)"
					stroke="var(--gold)"
					stroke-width="0.8"
				/>
			{/each}
			<g transform="translate({schNarrow ? 8 : sx0} 180)">
				<rect
					width="12"
					height="8"
					fill="var(--teal-soft)"
					stroke="var(--teal)"
					stroke-width="0.8"
				/><text x="17" y="8" class="lab">training data</text>
				<rect
					x={schNarrow ? 100 : 120}
					width="12"
					height="8"
					fill="var(--bg-2)"
					stroke="var(--line)"
					stroke-dasharray="2 2"
				/><text x={schNarrow ? 117 : 137} y="8" class="lab">gap = horizon</text>
				<rect
					x={schNarrow ? 204 : 250}
					width="12"
					height="8"
					fill="var(--gold-soft)"
					stroke="var(--gold)"
					stroke-width="0.8"
				/><text x={schNarrow ? 221 : 267} y="8" class="lab">test year</text>
			</g>
		</svg>
	</div>
	{#snippet caption()}
		Expanding-window evaluation, as in Study 1. Each year is predicted by a model fitted on all
		earlier days, with a gap equal to the forecast horizon so that no training target overlaps the
		test year. Studies 2 and 4 use the analogous temporal splits of their benchmarks; Study 3, whose
		records have no dates, uses repeated cross-validation.
	{/snippet}
</Figure>

<p>
	Two further rules matter for the comparison itself. Compare <em>nested</em> models, the same model with
	and without the topological block, so that any difference is the block’s. And put an interval on the
	difference with a bootstrap that respects dependence: blocks of consecutive days in Study 1, whole time
	steps in Study 4, cases and non-cases resampled separately within each test year in Study 2.
</p>

<h2>Calibrate a trend against a placebo</h2>
<p>
	A famous argument for topological crash signals is a trend: in the 250 days before a crash, a
	rolling statistic of the landscape norm rises steadily, and Kendall’s <M tex={String.raw`\tau`} /> between
	the statistic and time is close to one. But a rolling statistic is very persistent, and persistent series
	trend all the time. The fair question is how often a trend at least that strong appears in a 250-day
	stretch chosen with no crash in mind.
</p>

<Thm label="Definition" name="placebo p-value">
	<p>
		Compute <M tex={String.raw`\tau`} /> over every 250-day stretch of the sample. The placebo <M
			tex="p"
		/>-value of an event is the share of stretches whose <M tex={String.raw`\tau`} /> is at least as large
		as the one before the event.
	</p>
</Thm>

<Figure n={3} wide>
	<div class="controls">
		<label class="control">
			Persistence φ <span class="val">{phi}</span>
			<Slider min={0} max={phis.length - 1} step={1} bind:value={phiIdx} />
		</label>
		<label class="control">
			Event day <span class="val">{event}</span>
			<Slider min={L} max={T} step={5} bind:value={event} />
		</label>
		<button class="btn" onclick={() => (seed += 1)}>
			<Icon icon={ShuffleIcon} size={15} />New series
		</button>
	</div>
	<LinePlot
		series={[
			{ pts: seriesPts, color: 'var(--ink-faint)', width: 1 },
			{ pts: windowPts, color: 'var(--rose)', width: 1.8 }
		]}
		cursor={event}
		xDomain={[0, T]}
		xLabel="day"
		yLabel="statistic"
		width={860}
		height={220}
		label="A persistent series with the 250 days before the event highlighted"
	/>
	<div class="demo">
		<div>
			<Histogram
				values={placebo}
				observed={tauEvent}
				domain={[-1, 1]}
				bins={40}
				color="var(--violet)"
				xLabel="Kendall’s τ over a 250-day stretch"
				height={150}
				observedLabel="before the event"
			/>
		</div>
		<div class="readouts">
			<div><span>τ before the event</span><b class="rose">{tauEvent.toFixed(2)}</b></div>
			<div><span>placebo p</span><b class="gold">{pPlacebo.toFixed(2)}</b></div>
			<div><span>stretches with τ ≥ 0.6</span><b>{(100 * share(0.6)).toFixed(0)}%</b></div>
		</div>
	</div>
	{#snippet caption()}
		A simulated AR(1) series with persistence φ, standing in for a rolling statistic; there are no
		events in it. Rose: the 250 days before the chosen “event”. Histogram: τ over every 250-day
		stretch (step 5), the placebo distribution. With φ = 0 large trends never happen; with φ close
		to one they happen all the time, and a τ that looks dramatic has an unremarkable placebo p.
	{/snippet}
</Figure>

<Callout kind="paper" title="In the paper">
	<p>
		Study 1 reproduces the strong pre-Lehman trend of the norm and then calibrates it with exactly
		this placebo. The trend is real but not rare, and realised volatility and the norm’s Gaussian
		expectation trend even more strongly. Across 46 drawdowns in ten markets the trend test fires
		about as often as its false-positive rate. See <a href={resolve('/markets')}>Study 1</a>.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		A fraud model has an average precision of 0.05 on a test set where 1% of firm-years are cases.
		Is that bad?
	</summary>
	<p>
		Not necessarily: a random ranking would score 0.01, so the model is five times better than
		chance at the top of its ranking. AP must always be read against the base rate.
	</p>
</details>
<details class="check">
	<summary>
		Why leave a gap between the training data and the test year when the target is a 60-day
		drawdown?
	</summary>
	<p>
		The target of a day near the end of the training data depends on the next 60 days, which lie in
		the test year. Without a gap the model would be fitted on labels that already contain
		test-period prices.
	</p>
</details>
<details class="check">
	<summary>
		A trend statistic has τ = 0.9 before a crash and a placebo p of 0.03. Is it a crash signal?
	</summary>
	<p>
		Not on that evidence. One event at p = 0.03 is weak, and the right comparison is how often the
		test fires before crashes against how often it fires at random. It also matters whether a
		simpler series, such as volatility, shows the same trend.
	</p>
</details>

<style>
	.schema-wrap {
		min-width: 0;
	}
	.schema {
		width: 100%;
		height: auto;
		display: block;
	}
	.lab {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	.demo .readouts {
		border-top: none;
		padding-top: 0.4rem;
	}
</style>
