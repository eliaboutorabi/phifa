<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { FraudIcon } from '#lib/icons.js';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import ForceGraph from '#lib/components/ForceGraph.svelte';
	import R from '../../../results/fraud.json';
	import P from '../../../results/fraud_bm_profile.json';
	import LN from '../../../results/linear_null.json';

	interface BMNode {
		id: number;
		size: number;
		fraud: number;
		rate: number;
		centre: number[];
	}
	interface BMData {
		dims: string[];
		eps: number;
		nodes: BMNode[];
		links: { source: number; target: number; w: number }[];
	}
	let bm = $state.raw<BMData | null>(null);
	onMount(async () => {
		const r = await fetch(asset('data/fraud_ballmapper.json'));
		bm = await r.json();
	});
	let selected = $state<number | null>(null);
	let minSize = $state(1);
	let minApplied = $state(1);
	const graph = $derived.by(() => {
		if (!bm) return null;
		const keep = new Set(bm.nodes.filter((n) => n.size >= minApplied).map((n) => n.id));
		return {
			nodes: bm.nodes
				.filter((n) => keep.has(n.id))
				.map((n) => ({ id: n.id, size: n.size, value: n.rate })),
			links: bm.links.filter((l) => keep.has(l.source) && keep.has(l.target))
		};
	});
	const sel = $derived(bm && selected != null ? bm.nodes.find((n) => n.id === selected) : null);
	const dimLabel: Record<string, string> = {
		ch_rsst: 'Accruals (RSST)',
		dch_rec: 'Δ receivables',
		dch_inv: 'Δ inventory',
		soft_assets: 'Soft assets',
		ch_cs: 'Δ cash sales',
		ch_roa: 'Δ ROA',
		log_at: 'Size (log assets)'
	};

	type Row = { model: string; features: string; auc: number; ndcg1: number };
	const summary = R.summary as Row[];
	const sets = [
		'raw28',
		'raw28+geo',
		'raw28+tda',
		'raw28+geo+tda',
		'ratios',
		'ratios+geo',
		'ratios+geo+tda',
		'geo',
		'tda'
	];
	const setLabel: Record<string, string> = {
		raw28: '28 raw items',
		'raw28+geo': 'raw + geometry',
		'raw28+tda': 'raw + topology',
		'raw28+geo+tda': 'raw + geometry + topology',
		ratios: '15 ratio ranks',
		'ratios+geo': 'ratios + geometry',
		'ratios+geo+tda': 'ratios + geometry + topology',
		geo: 'geometry only',
		tda: 'topology only'
	};
	const cell = (m: string, f: string) => summary.find((r) => r.model === m && r.features === f)!;
	const boot = R.paired_bootstrap_delta_auc as unknown as Record<
		string,
		{ mean: number; lo: number; hi: number }
	>;
	const firm = R.firm_recode as unknown as {
		summary: Row[];
		paired_bootstrap_delta_auc: Record<string, { mean: number; lo: number; hi: number }>;
	};
	const bms = R.ball_mapper as unknown as Record<
		string,
		{
			eps: number;
			n_balls: number;
			n_edges: number;
			median_ball_size: number;
			morans_I: number;
			morans_I_null_q95: number;
			morans_I_p: number;
			top_balls_fraud_capture: number;
			top_balls_firm_share: number;
			top_capture_null_q95: number;
			top_capture_p: number;
		}
	>;
	const b55 = bms['0.55'];
	const lnf = LN.aaer.moran_score_null['0.55'];
	const pct = (v: number, d = 0) => (100 * v).toFixed(d) + '%';
	const sgn = (v: number, d = 3) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
	const keyDelta = boot['rusboost: raw28+geo+tda vs raw28+geo'];
</script>

<svelte:head>
	<title>Accounting fraud · phifa</title>
	<meta
		name="description"
		content="Ball Mapper and local persistent homology on the public AAER accounting-fraud benchmark of Bao et al. (2020), tested out of time."
	/>
</svelte:head>

<section class="plate head">
	<p class="eyebrow"><Icon icon={FraudIcon} size={15} />Study 2 · Accounting fraud</p>
	<h1>Where do misstatements live?</h1>
	<p class="lede">
		The SEC's Accounting and Auditing Enforcement Releases name firms that misstated their accounts.
		Bao and co-authors turned them into a public benchmark of 146,045 US firm-years and showed that
		a boosted ensemble on 28 raw accounting items beats ratio-based models. No one had looked at the
		benchmark through topology. We map it with Ball Mapper and ask whether the local shape of a
		firm's neighbourhood in ratio space predicts misstatement out of time.
	</p>
</section>

<section class="plate verdict panel">
	<div>
		<span class="stat">{b55.morans_I.toFixed(2)}</span>
		<span class="stat-label">
			Moran's I of the misstatement rate on the Ball Mapper graph; its 95th percentile under
			within-year label shuffling is {b55.morans_I_null_q95.toFixed(2)}
		</span>
	</div>
	<div>
		<span class="stat">{lnf.score_null.mean.toFixed(2)}</span>
		<span class="stat-label">
			Moran's I when labels are shuffled only among firm-years with the same linear score (p = {lnf.score_null.p.toFixed(
				2
			)}): the map's structure is the gradient of a straight line
		</span>
	</div>
	<div>
		<span class="stat">{sgn(keyDelta.mean)}</span>
		<span class="stat-label">
			change in out-of-time AUC when local topology is added to raw items and local geometry
			(RUSBoost; 95% interval {sgn(keyDelta.lo)} to {sgn(keyDelta.hi)})
		</span>
	</div>
</section>

{#if !bm || !graph}
	<p class="plate faint ui">Loading the Ball Mapper atlas…</p>
{:else}
	<section class="wide lab panel">
		<div>
			<ForceGraph
				nodes={graph.nodes}
				links={graph.links}
				width={760}
				height={560}
				valueLabel="AAER rate"
				vmax={0.025}
				{selected}
				onselect={(id) => (selected = id)}
			/>
		</div>
		<aside class="side ui">
			<label class="control">
				<span>hide balls with fewer than {minSize} firm-years</span>
				<input
					type="range"
					min="1"
					max="3000"
					step="10"
					bind:value={minSize}
					onchange={() => {
						minApplied = minSize;
						selected = null;
					}}
				/>
			</label>
			<div class="kv"><span>radius ε</span><b>{bm.eps}</b></div>
			<div class="kv"><span>balls shown</span><b>{graph.nodes.length} of {bm.nodes.length}</b></div>
			{#if sel}
				<div class="selbox">
					<p class="eyebrow small">Selected ball</p>
					<p>{sel.size.toLocaleString()} firm-years, {sel.fraud} misstating ({pct(sel.rate, 2)})</p>
					<p class="faint tiny">Centre firm-year's percentile within its fiscal year:</p>
					{#each bm.dims as d, k (d)}
						<div class="bar-row">
							<span>{dimLabel[d] ?? d}</span>
							<span class="bar"><i style:width="{sel.centre[k] * 100}%"></i></span>
							<span class="num">{Math.round(sel.centre[k] * 100)}</span>
						</div>
					{/each}
				</div>
			{:else}
				<p class="faint tiny">
					Each node is a ball of firm-years within ε of a centre in a seven-dimensional space of
					within-year percentile ranks (five Dechow et al. misstatement signals, the change in ROA
					and size). Balls are joined when they share a firm-year. Colour is the share of firm-years
					later named in an AAER. Click a ball to see its profile.
				</p>
			{/if}
		</aside>
	</section>
{/if}

<section class="prose">
	<h2>Protocol</h2>
	<p>
		We follow Bao et al. exactly. Each test year from 2003 to 2008 is predicted by models trained on
		1991 to two years earlier, which leaves a year for misstatements to come to light. Serial frauds
		are handled as in their published code: training firm-years that belong to the same AAER case as
		a test-year fraud are recoded as clean, so the model cannot simply recognise a case it has seen.
		Walker showed that this rule is fragile when case identifiers are inconsistent, so we repeat the
		main comparisons under a firm-level rule that recodes every training year of any firm that
		misstates in the test year. In these data the two rules recode almost the same firm-years.
	</p>
	<p>
		For each firm-year we add two blocks of features computed from its 40 nearest neighbours among
		firms of the same fiscal year in a 15-dimensional space of within-year percentile ranks (14
		ratios and size).
		<em>Topology</em>: summaries of the Vietoris–Rips persistence of that neighbourhood, raw and
		scale-normalised. <em>Geometry</em>: neighbour distance, centrality, anisotropy, local dimension
		and offset. The geometry block is there so that topology is not credited with what plain
		geometry already knows.
	</p>
</section>

<section class="plate">
	<table class="data">
		<thead>
			<tr>
				<th>Features</th>
				<th class="num">RUSBoost AUC</th>
				<th class="num">NDCG@1%</th>
				<th class="num">Gradient boosting AUC</th>
				<th class="num">NDCG@1%</th>
			</tr>
		</thead>
		<tbody>
			{#each sets as f (f)}
				<tr class:tda={f.includes('tda')}>
					<td>{setLabel[f]}</td>
					<td class="num">{cell('rusboost', f).auc.toFixed(3)}</td>
					<td class="num faint">{cell('rusboost', f).ndcg1.toFixed(3)}</td>
					<td class="num">{cell('hgb', f).auc.toFixed(3)}</td>
					<td class="num faint">{cell('hgb', f).ndcg1.toFixed(3)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="figure-caption">
		Mean over the six test years 2003–2008 of the out-of-time AUC and NDCG at the top 1%, with
		scores averaged over five (RUSBoost) or three (gradient boosting) seeds. RUSBoost: at most 300
		trees, learning rate 0.1, minimum leaf size 5, the settings of Bao et al.; this is the
		imbalanced-learn learner, which stops adding trees early, not their MATLAB learner.
	</p>

	<table class="data deltas">
		<thead>
			<tr>
				<th>Comparison (paired bootstrap over firms)</th><th class="num">ΔAUC</th><th class="num">
					95% interval
				</th>
			</tr>
		</thead>
		<tbody>
			{#each Object.entries(boot) as [k, v] (k)}
				<tr>
					<td>
						{k
							.replace('rusboost', 'RUSBoost')
							.replace('hgb', 'Gradient boosting')
							.replace(/raw28/g, 'raw')
							.replace(/\+/g, ' + ')}
					</td>
					<td class="num">{sgn(v.mean)}</td>
					<td class="num" class:hot={v.lo > 0} class:cold={v.hi < 0}>{sgn(v.lo)} to {sgn(v.hi)}</td>
				</tr>
			{/each}
			{#each Object.entries(firm.paired_bootstrap_delta_auc) as [k, v] (k)}
				<tr>
					<td>
						{k
							.replace('rusboost', 'RUSBoost')
							.replace('hgb', 'Gradient boosting')
							.replace(/raw28/g, 'raw')
							.replace(/\+/g, ' + ')}, firm-level recode
					</td>
					<td class="num">{sgn(v.mean)}</td>
					<td class="num" class:hot={v.lo > 0} class:cold={v.hi < 0}>{sgn(v.lo)} to {sgn(v.hi)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<section class="prose">
	<h2>What the atlas shows</h2>
	<p>
		Misstatement is not spread evenly over ratio space. On the Ball Mapper graph ({b55.n_balls.toLocaleString()}
		balls at ε = {b55.eps}), neighbouring regions have similar AAER rates: Moran's I is {b55.morans_I.toFixed(
			2
		)}, against a 95th percentile of {b55.morans_I_null_q95.toFixed(2)} when labels are shuffled within
		each fiscal year (p &lt; 0.005, 200 draws). Ranking balls by their AAER rate and taking the top ones
		until they hold a tenth of the balls' memberships gives {pct(b55.top_balls_firm_share)} of firm-years
		(balls overlap) and {pct(b55.top_balls_fraud_capture)} of misstatements; the same selection on shuffled
		labels captures at most {pct(b55.top_capture_null_q95)} (95th percentile), because picking the highest-rate
		balls also picks up noise. The balls with the highest rates are centred, on average, at the {Math.round(
			100 * P.top_decile_profile[0]
		)}th percentile of accruals, the {Math.round(100 * P.top_decile_profile[3])}th of soft assets
		and the {Math.round(100 * P.top_decile_profile[6])}th of size, against
		{Math.round(100 * P.lower_half_profile[0])}, {Math.round(100 * P.lower_half_profile[3])} and {Math.round(
			100 * P.lower_half_profile[6]
		)} for the lower half of balls. Size is the strongest single correlate, which partly reflects which
		firms the SEC pursues. The map is a useful screening picture: an auditor or regulator can see which
		combinations of accruals, receivables, inventory and soft assets have historically gone with enforcement.
	</p>
	<h2>What a straight line already knows</h2>
	<p>
		Is the high-rate region something a linear model would miss? We fit a logistic regression of
		misstatement on the same seven ranks and shuffle the labels again, but this time only among
		firm-years of the same fiscal year with nearly the same score (20 bins per year). This null
		keeps everything the linear score knows. Moran's I under it averages {lnf.score_null.mean.toFixed(
			2
		)}, against {lnf.morans_I.toFixed(2)} observed (p = {lnf.score_null.p.toFixed(2)}; at ε = 0.45, {LN.aaer.moran_score_null[
			'0.45'
		].score_null.mean.toFixed(2)} against {LN.aaer.moran_score_null['0.45'].morans_I.toFixed(2)}).
		The connected high-rate region is accounted for by the high end of a linear score in accruals,
		soft assets and size. Misstatements are rare, so the test cannot rule out a small pocket beyond
		that score. The same holds in the
		<a href={resolve('/bankruptcy')}>failure study</a>, where you can recolour the map by the linear
		score yourself.
	</p>
	<h2>What the topology does not do</h2>
	<p>
		As predictors, local topological features carry some information on their own (an AUC of
		{cell('rusboost', 'tda').auc.toFixed(2)} with RUSBoost, above the {cell(
			'rusboost',
			'geo'
		).auc.toFixed(2)} of geometry alone), but it is information the raw accounting items already contain.
		Adding them to the raw-item model does not raise the out-of-time AUC under either serial-fraud rule.
		The lesson matches the <a href={resolve('/markets')}>markets</a>
		and <a href={resolve('/bankruptcy')}>failure</a> studies: topology draws a faithful picture of where
		risk sits, but on tabular data the picture is one a linear score already contains, and topology is
		not a shortcut to better prediction.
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
	tr.tda td:first-child {
		color: var(--blue);
	}
	.deltas {
		margin-top: 2rem;
	}
	.hot {
		color: var(--teal) !important;
	}
	.cold {
		color: var(--rose) !important;
	}
	@media (max-width: 900px) {
		.lab,
		.verdict {
			grid-template-columns: 1fr;
		}
	}
</style>
