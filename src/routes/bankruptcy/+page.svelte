<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { FailureIcon, ShuffleIcon, RefreshIcon } from '#lib/icons.js';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import ForceGraph from '#lib/components/ForceGraph.svelte';
	import { ballMapper, moransI, rng } from '#lib/tda/index.js';
	import { logisticScores, scoreBins, shuffleWithin } from '#lib/stats.js';
	import R from '../../../results/bankruptcy.json';
	import LN from '../../../results/linear_null.json';
	import TP from '../../../results/taiwan_power.json';

	interface Bk {
		dims: string[];
		points: number[][];
		bankrupt: number[];
	}
	let data = $state.raw<Bk | null>(null);
	onMount(async () => {
		const r = await fetch(asset('data/bankruptcy.json'));
		data = await r.json();
	});

	let eps = $state(0.15);
	let epsApplied = $state(0.15);
	let seed = $state(0);
	let selected = $state<number | null>(null);

	const order = $derived.by(() => {
		if (!data) return [];
		const u = rng(seed + 1);
		const o = data.points.map((_, i) => i);
		for (let i = o.length - 1; i > 0; i--) {
			const j = Math.floor(u() * (i + 1));
			[o[i], o[j]] = [o[j], o[i]];
		}
		return o;
	});
	const base = $derived.by(() => {
		if (!data) return null;
		const t0 = performance.now();
		const g = ballMapper(data.points, epsApplied, order);
		return { g, ms: performance.now() - t0 };
	});

	// What colours the map: the observed failures, or one of the comparisons.
	type Colour = 'observed' | 'shuffled' | 'scoreShuffled' | 'score';
	const COLOURS: { k: Colour; t: string; d: string }[] = [
		{ k: 'observed', t: 'Observed failures', d: 'share of firms in the ball that failed' },
		{
			k: 'shuffled',
			t: 'Labels shuffled',
			d: 'one draw with the 220 failure labels shuffled over all firms'
		},
		{
			k: 'scoreShuffled',
			t: 'Shuffled within score bins',
			d: 'one draw with labels shuffled only among firms with nearly the same linear score (100 bins)'
		},
		{
			k: 'score',
			t: 'Linear score',
			d: 'mean predicted failure probability of a logistic regression on the five ranks, fitted in your browser'
		}
	];
	let colourBy = $state<Colour>('observed');
	let draw = $state(1);
	const score = $derived(data ? logisticScores(data.points, data.bankrupt) : []);
	const bins = $derived(score.length ? scoreBins(score, 100) : []);
	const values = $derived.by((): number[] => {
		if (!data) return [];
		const y = data.bankrupt;
		if (colourBy === 'shuffled') return shuffleWithin(y, [y.map((_, i) => i)], draw);
		if (colourBy === 'scoreShuffled') return shuffleWithin(y, bins, draw);
		if (colourBy === 'score') return score;
		return y;
	});
	const graph = $derived.by(() => {
		if (!data || !base) return null;
		const y = data.bankrupt;
		const v = values;
		const nodes = base.g.nodes.map((n) => {
			const b = n.members.reduce((s, i) => s + y[i], 0);
			const val = n.members.reduce((s, i) => s + v[i], 0) / n.members.length;
			return {
				id: n.id,
				size: n.members.length,
				value: val,
				bankrupt: b,
				centre: data!.points[n.centre]
			};
		});
		const I = moransI(
			nodes.map((n) => n.value),
			base.g.links
		);
		return { nodes, links: base.g.links, I, ms: base.ms };
	});
	const sel = $derived(
		graph && selected != null ? graph.nodes.find((n) => n.id === selected) : null
	);
	const nBk = $derived(data ? data.bankrupt.reduce((a, b) => a + b, 0) : 0);

	const cv = R.cv as unknown as Record<
		string,
		{ auc_mean: number; auc_sd: number; ap_mean: number; ap_sd: number }
	>;
	const cvd = R.cv as unknown as Record<
		string,
		{ d_auc_mean: number; d_auc_share_positive: number; d_ap_mean: number }
	>;
	const nb = R.neighbours['10'];
	const bm15 = R.ball_mapper['0.15'];
	const dz = R.danger_zone;
	const ln = LN.taiwan;
	const m15 = ln.moran_score_null['0.15'];
	const lnz = ln.zone;
	const lnf = LN.aaer.moran_score_null['0.55'];
	const rows = Object.keys(cv).filter((k) => !k.includes('minus'));
	const pct = (v: number, d = 0) => (100 * v).toFixed(d) + '%';
</script>

<svelte:head>
	<title>Corporate failure · phifa</title>
	<meta
		name="description"
		content="Ball Mapper of 6,819 records of Taiwanese companies in an Altman-style ratio space, computed live in the browser, tested against a linear score, and a test of whether local topology predicts bankruptcy."
	/>
</svelte:head>

<section class="plate head">
	<p class="eyebrow"><Icon icon={FailureIcon} size={15} />Study 3 · Corporate failure</p>
	<h1>The shape of corporate failure</h1>
	<p class="lede">
		Altman's Z-score draws a straight line through ratio space: firms on one side are safe, firms on
		the other are in a "danger zone". Ball Mapper lets us look at the shape of that space instead.
		We place
		{R.n.toLocaleString()} Taiwanese firms ({R.n_bankrupt} of which failed) in a five-dimensional, Altman-style
		ratio space, ask where the failures sit, and then ask whether the map shows anything a straight line
		does not.
	</p>
</section>

<section class="plate verdict panel">
	<div>
		<span class="stat">{nb.lift.toFixed(1)}×</span>
		<span class="stat-label">
			a failed firm's 10 nearest neighbours are failed firms {nb.lift.toFixed(1)} times as often as chance;
			yet {pct(nb.share_bankrupt_with_no_bankrupt_neighbour)} of failures have no failed neighbour at
			all
		</span>
	</div>
	<div>
		<span class="stat">{pct(ln.neighbours_score_null.null_mean, 1)}</span>
		<span class="stat-label">
			failed share among those neighbours when labels are shuffled only among firms with the same
			linear score; observed {pct(ln.neighbours_score_null.obs_share, 1)}. A straight line
			reproduces the whole pattern
		</span>
	</div>
	<div>
		<span class="stat">
			{cvd['All-95 + geo + TDA GBM minus All-95 + geo GBM'].d_auc_mean >= 0 ? '+' : ''}{cvd[
				'All-95 + geo + TDA GBM minus All-95 + geo GBM'
			].d_auc_mean.toFixed(3)}
		</span>
		<span class="stat-label">
			change in cross-validated AUC from adding local persistent-homology features to all 95 ratios
			and local geometry
		</span>
	</div>
</section>

{#if !data || !graph}
	<p class="plate faint ui">Loading 6,819 firms…</p>
{:else}
	<section class="wide lab panel">
		<div class="g">
			<ForceGraph
				nodes={graph.nodes}
				links={graph.links}
				width={760}
				height={560}
				valueLabel={colourBy === 'score' ? 'mean linear score' : 'share failed'}
				vmax={0.3}
				{selected}
				onselect={(id) => (selected = id)}
				seed={seed + 3}
			/>
		</div>
		<aside class="side ui">
			<label class="control">
				<span>ball radius ε = {eps.toFixed(3)} (in percentile units)</span>
				<input
					type="range"
					min="0.08"
					max="0.3"
					step="0.005"
					bind:value={eps}
					onchange={() => {
						epsApplied = eps;
						selected = null;
					}}
				/>
			</label>
			<button
				class="btn"
				onclick={() => {
					seed += 1;
					selected = null;
				}}
			>
				<Icon icon={ShuffleIcon} size={15} />Redraw the ε-net (new random order)
			</button>
			<fieldset class="colour">
				<legend>Colour the balls by</legend>
				{#each COLOURS as c (c.k)}
					<label class:on={colourBy === c.k} title={c.d}>
						<input type="radio" name="colour" value={c.k} bind:group={colourBy} />
						{c.t}
					</label>
				{/each}
				{#if colourBy === 'shuffled' || colourBy === 'scoreShuffled'}
					<button class="btn tiny-btn" onclick={() => (draw += 1)}>
						<Icon icon={RefreshIcon} size={13} />New draw
					</button>
				{/if}
				<p class="faint tiny">{COLOURS.find((c) => c.k === colourBy)?.d}.</p>
			</fieldset>
			<div class="kv"><span>balls</span><b>{graph.nodes.length}</b></div>
			<div class="kv"><span>edges</span><b>{graph.links.length}</b></div>
			<div class="kv"><span>Moran's I of this colouring</span><b>{graph.I.toFixed(3)}</b></div>
			<div class="kv"><span>computed in your browser</span><b>{graph.ms.toFixed(0)} ms</b></div>
			<div class="kv">
				<span>failed firms</span><b>{nBk} of {data.points.length.toLocaleString()}</b>
			</div>
			{#if sel}
				<div class="selbox">
					<p class="eyebrow small">Selected ball</p>
					<p>{sel.size} firms, {sel.bankrupt} failed ({pct(sel.value, 1)})</p>
					<p class="faint tiny">Centre firm's percentile on each ratio:</p>
					{#each data.dims as d, k (d)}
						<div class="bar-row">
							<span>{d}</span>
							<span class="bar"><i style:width="{sel.centre[k] * 100}%"></i></span>
							<span class="num">{Math.round(sel.centre[k] * 100)}</span>
						</div>
					{/each}
				</div>
			{:else}
				<p class="faint tiny">
					Each node is a ball of firms within ε of a centre firm in the five-ratio percentile space;
					two balls are joined when they share a firm. Click a node to see where it sits. The graph
					is recomputed from scratch when you release the slider. Switch the colouring to compare
					the observed map with a linear score and with the two nulls.
				</p>
			{/if}
		</aside>
	</section>
{/if}

<section class="prose">
	<h2>The data</h2>
	<p>
		The UCI Taiwanese bankruptcy dataset, from Liang and co-authors, contains 95 financial ratios
		for
		{R.n.toLocaleString()} records of Taiwanese companies from the Taiwan Economic Journal, 1999 to 2009,
		with a label for the {R.n_bankrupt} that failed under the business regulations of the Taiwan Stock
		Exchange. There are no missing values and the licence is CC BY 4.0, which is why the full cloud can
		be served to this page. The records carry no company identifiers or dates, so the study is a cross-section;
		we call them firms. We map five ratios that mirror Altman's: working capital, retained earnings, return
		on assets and asset turnover, each over total assets where that applies, and equity to liabilities.
		Every ratio is replaced by its percentile rank, so distances mean the same thing in every direction.
	</p>

	<h2>Where failures sit</h2>
	<p>
		Failure is strongly localised. Among the 10 nearest neighbours of a failed firm, {pct(
			nb.obs_share_bankrupt_neighbours,
			1
		)}
		are failed firms, against {pct(nb.null_mean, 1)} when labels are shuffled (p &lt; 0.001). On the Ball
		Mapper graph at ε = 0.15 ({bm15.n_balls.toLocaleString()} balls), Moran's I of the failure rate is
		{m15.morans_I.toFixed(2)}, far above its permutation 95th percentile of {m15.label_null.q95.toFixed(
			2
		)}: neighbouring regions have similar failure rates. Half of all failures can be covered by
		balls holding {pct(bm15.firm_share_to_cover_half_of_bankrupt, 1)} of firms, against {pct(
			bm15.cover_half_null_mean,
			1
		)} when labels are shuffled.
	</p>
	<p>
		The localisation is not uniform either. A logistic score on the same five ratios defines a
		linear danger zone (its top decile), which holds {pct(dz.share_of_bankrupt_in_zone)} of the failures.
		Inside it, the {dz.n_zone_balls} Ball Mapper balls have failure rates from {dz.zone_ball_rate_quantiles[0].toFixed(
			2
		)} to {dz.zone_ball_rate_quantiles[4].toFixed(2)}, with a median of {dz.zone_ball_rate_quantiles[2].toFixed(
			2
		)}, and {dz.zone_balls_with_zero_bankrupt} of them contain no failure at all. That spread is more
		than chance: the size-weighted standard deviation of the rates is {lnz.rate_sd_obs.toFixed(3)},
		against {lnz.null_within_zone.mean.toFixed(3)} when labels are shuffled inside the zone (p &lt; 0.001).
		This is the picture Qiu and co-authors drew for US firms: some firms in the danger zone sit where
		failure has not occurred.
	</p>

	<h2>What a straight line already knows</h2>
	<p>
		A linear score is smooth, so neighbouring firms have similar scores and similar risk. Spatial
		structure on the map follows from that alone. To ask whether the map shows anything more, we
		shuffle the failure labels only among firms with nearly the same score, in 100 equal-count bins.
		This keeps everything the linear score knows and destroys everything else. Under this null, the
		share of failed neighbours is {pct(ln.neighbours_score_null.null_mean, 1)}
		(observed {pct(ln.neighbours_score_null.obs_share, 1)}, p = {ln.neighbours_score_null.p.toFixed(
			2
		)}), Moran's I at ε = 0.15 is
		{m15.score_null.mean.toFixed(2)} on average (observed {m15.morans_I.toFixed(2)}, p = {m15.score_null.p.toFixed(
			2
		)}), and the spread of failure rates inside the danger zone is {lnz.null_within_score_bins.mean.toFixed(
			3
		)} (observed {lnz.rate_sd_obs.toFixed(3)}, p = {lnz.null_within_score_bins.p.toFixed(2)}). The
		safe and unsafe pockets of the danger zone are its low-score and high-score ends: the rank
		correlation between a pocket's failure rate and its mean score is {lnz.spearman_rate_vs_score.toFixed(
			2
		)}. The same is true of the <a href={resolve('/fraud')}>fraud map</a>, where Moran's I of {lnf.morans_I.toFixed(
			2
		)} compares with
		{lnf.score_null.mean.toFixed(2)} under the linear-score null. Use the colour buttons above to see
		it: the map coloured by the linear score, or by a draw of this null, looks like the map of observed
		failures.
	</p>

	<h2>Does the shape predict?</h2>
	<p>
		For each firm we took its 30 nearest neighbours in the five-ratio space and computed local
		persistent homology (H₀ and H₁ summaries, raw and scale-normalised) and a set of ordinary
		local-geometry controls: neighbour distance, centrality, local dimension and offset. We then
		compared models with and without these features in repeated, stratified five-fold
		cross-validation.
	</p>
</section>

<section class="plate">
	<table class="data">
		<thead>
			<tr>
				<th>Features and model</th><th class="num">AUC</th><th class="num">± sd</th><th class="num">
					Average precision
				</th><th class="num">± sd</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as k (k)}
				<tr class:tda={k.includes('TDA')}>
					<td>{k}</td>
					<td class="num">{cv[k].auc_mean.toFixed(3)}</td>
					<td class="num faint">{cv[k].auc_sd.toFixed(3)}</td>
					<td class="num">{cv[k].ap_mean.toFixed(3)}</td>
					<td class="num faint">{cv[k].ap_sd.toFixed(3)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="figure-caption">
		Five-fold stratified cross-validation repeated ten times (50 fits per row). "geo" is local
		geometry from the 30 nearest neighbours; "TDA" is local persistent homology of the same
		neighbourhood. Logistic models are class-weighted; GBM is histogram gradient boosting.
	</p>
</section>

<section class="prose">
	<p>
		Local topology adds nothing once the ratios are in the model: the changes in AUC are about a
		tenth of the fold-to-fold standard deviation, and average precision falls. Gradient boosting on
		the five ratios does no better than the logistic regression, which leaves little non-linear
		structure for topology to describe. The lesson matches the <a href={resolve('/fraud')}>
			fraud study
		</a>. Ball Mapper draws a faithful and readable picture of where failure has concentrated, which
		is useful for explaining a score to an analyst, but in these data the picture is the picture of
		a linear score, as far as the test can see. Simulated on these firms, the neighbour test finds a
		pocket of 1% of firms that fail at a rate of 40% in {pct(TP.designs['risky pocket 1%, rate 0.4'].in_knn, 0)}
		of samples, but one that fails at 20% in only {pct(TP.designs['risky pocket 1%, rate 0.2'].in_knn, 0)}.
	</p>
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
	.lab {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 1.5rem;
		padding: 1.2rem;
		margin-bottom: 2rem;
	}
	.side {
		display: grid;
		gap: 0.5rem;
		align-content: start;
		font-size: 0.8rem;
	}
	.kv {
		display: flex;
		justify-content: space-between;
		border-bottom: 1px solid var(--line-faint);
		padding-bottom: 0.2rem;
	}
	.kv span {
		color: var(--ink-dim);
	}
	.kv b {
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.selbox {
		margin-top: 0.6rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		padding: 0.7rem;
		background: var(--gold-soft);
	}
	.selbox p {
		margin: 0 0 0.3rem;
	}
	.bar-row {
		display: grid;
		grid-template-columns: 7.5rem 1fr 2rem;
		gap: 0.4rem;
		align-items: center;
		font-size: 0.72rem;
	}
	.bar {
		height: 6px;
		background: var(--bg-3);
		border-radius: 3px;
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--gold);
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.small {
		font-size: 0.66rem;
	}
	.tiny {
		font-size: 0.74rem;
		line-height: 1.5;
	}
	.colour {
		border: 1px solid var(--line-faint);
		border-radius: var(--radius-sm);
		padding: 0.5rem 0.7rem 0.6rem;
		margin: 0.3rem 0;
		display: grid;
		gap: 0.25rem;
	}
	.colour legend {
		color: var(--ink-dim);
		font-size: 0.72rem;
		padding: 0 0.3rem;
	}
	.colour label {
		display: flex;
		gap: 0.45rem;
		align-items: center;
		cursor: pointer;
		color: var(--ink-dim);
	}
	.colour label.on {
		color: var(--gold-bright);
	}
	.colour input {
		accent-color: var(--gold);
	}
	.tiny-btn {
		padding: 0.25rem 0.6rem;
		font-size: 0.72rem;
		justify-self: start;
	}
	tr.tda td:first-child {
		color: var(--blue);
	}
	@media (max-width: 900px) {
		.lab,
		.verdict {
			grid-template-columns: 1fr;
		}
	}
</style>
