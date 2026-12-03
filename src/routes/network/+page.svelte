<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { NetworkIcon, ChevronRightIcon } from '#lib/icons.js';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import EgoGraph from '#lib/components/EgoGraph.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import Barcode from '#lib/components/Barcode.svelte';
	import { ripsDistances, type Pair } from '#lib/tda/index.js';
	import E from '../../../results/elliptic.json';
	import stepsCsv from '../../../results/elliptic_by_step.csv?raw';

	interface Ego {
		tx: number;
		step: number;
		label: number;
		cls: number[];
		hop: number[];
		edges: [number, number, number, number][];
		cycle_rank: number;
	}
	let egos = $state.raw<Ego[]>([]);
	onMount(async () => {
		const r = await fetch(asset('data/elliptic_egos.json'));
		egos = ((await r.json()) as { egos: Ego[] }).egos;
	});

	type Group = 'illicit-loop' | 'illicit-tree' | 'licit-loop' | 'licit-tree';
	const GROUPS: { k: Group; t: string }[] = [
		{ k: 'illicit-loop', t: 'Illicit, with a cycle' },
		{ k: 'illicit-tree', t: 'Illicit, no cycle' },
		{ k: 'licit-loop', t: 'Licit, with a cycle' },
		{ k: 'licit-tree', t: 'Licit, no cycle' }
	];
	let group = $state<Group>('illicit-loop');
	let idx = $state(0);
	const members = $derived(
		egos.filter(
			(e) =>
				(group.startsWith('illicit') ? e.label === 1 : e.label === 0) &&
				(group.endsWith('loop') ? e.cycle_rank > 0 : e.cycle_rank === 0)
		)
	);
	const ego = $derived(members.length ? members[idx % members.length] : null);
	const wmax = $derived(ego ? Math.max(...ego.edges.map((e) => e[2])) : 1);
	let frac = $state(1);
	const t = $derived(frac * wmax);

	const ph = $derived.by(() => {
		if (!ego) return null;
		const n = ego.cls.length;
		const D = new Float64Array(n * n).fill(Infinity);
		for (let i = 0; i < n; i++) D[i * n + i] = 0;
		for (const [a, b, w] of ego.edges) {
			D[a * n + b] = w;
			D[b * n + a] = w;
		}
		return ripsDistances(D, n);
	});
	const aliveAt = (p: Pair, s: number) => p.birth <= s && s < p.death;
	const alive = $derived(ph ? ph.h1.filter((p) => aliveAt(p, t)) : []);
	const essential = $derived(ph ? ph.h1.filter((p) => !Number.isFinite(p.death)).length : 0);
	const edgesOn = $derived(ego ? ego.edges.filter((e) => e[2] <= t).length : 0);

	// ------------------------------------------------------------------ results
	const S = E.summary as Record<string, Record<string, { auc: number; ap: number; f1: number }>>;
	const C = E.paired_block_bootstrap as Record<
		string,
		Record<string, { mean: number; lo: number; hi: number }>
	>;
	const cyc = E.cycle_test;
	const SETS: { k: string; t: string }[] = [
		{ k: 'LF', t: 'local features (LF)' },
		{ k: 'LF+graph', t: 'LF + graph statistics' },
		{ k: 'LF+graph+topo', t: 'LF + graph + ego topology' },
		{ k: 'LF+graph+cloud', t: 'LF + graph + feature-space PH' },
		{ k: 'AF', t: 'all features (AF)' },
		{ k: 'AF+graph+agg', t: 'AF + graph + aggregation' },
		{ k: 'AF+graph+agg+topo', t: 'AF + graph + aggregation + ego topology' },
		{ k: 'AF+graph+agg+cloud', t: 'AF + graph + aggregation + feature-space PH' },
		{ k: 'graph', t: 'graph statistics only' },
		{ k: 'topo', t: 'ego topology only' },
		{ k: 'graph+topo', t: 'graph + ego topology' }
	];
	const apMax = $derived(
		Math.max(...SETS.map((s) => Math.max(S.rf[s.k].ap, S.hgb[s.k].ap)), S.graph.GCN.ap)
	);
	const dTopo = C['hgb: AF+graph+agg+topo vs AF+graph+agg'].ap;
	const dAgg = C['hgb: AF+graph+agg vs AF'].ap;

	// per-step F1 (test steps), parsed from the results CSV
	const rows = stepsCsv
		.trim()
		.split('\n')
		.slice(1)
		.map((l) => l.split(','))
		.map(([model, features, step, , , ap, f1]) => ({
			model,
			features,
			step: +step,
			ap: +ap,
			f1: +f1
		}));
	const LINES = [
		{ m: 'rf', f: 'AF', c: 'var(--gold)', t: 'RF, all features' },
		{ m: 'hgb', f: 'AF+graph+agg', c: 'var(--teal)', t: 'boosting + graph + aggregation' },
		{ m: 'hgb', f: 'AF+graph+agg+topo', c: 'var(--blue)', t: '… + ego topology' },
		{ m: 'graph', f: 'GCN', c: 'var(--rose)', t: 'GCN' }
	];
	// both figures are drawn at the width of the text column, so their type never shrinks
	let lw = $state(0);
	const W = $derived(lw > 0 ? lw : 620);
	const H = $derived(Math.round(Math.min(240, Math.max(190, W * 0.36))));
	const mg = { l: 34, r: 10, t: 12, b: 24 };
	const sx = (s: number) => mg.l + ((s - 35) / 14) * (W - mg.l - mg.r);
	const sy = (v: number) => mg.t + (1 - v) * (H - mg.t - mg.b);

	let bw = $state(0);
	const BW = $derived(bw > 0 ? bw : 640);
	const stacked = $derived(BW < 560); // narrow: each label sits above its pair of bars
	const bx0 = $derived(stacked ? 0 : 250);
	const bLen = $derived(BW - bx0 - 46);
	const rowH = $derived(stacked ? 34 : 22);
	const barY = (i: number) => 8 + i * rowH + (stacked ? 14 : 0);
	const bH = $derived(8 + SETS.length * rowH + 30);
	const path = (m: string, f: string) =>
		rows
			.filter((r) => r.model === m && r.features === f && Number.isFinite(r.f1))
			.map((r, i) => `${i ? 'L' : 'M'}${sx(r.step).toFixed(1)},${sy(r.f1).toFixed(1)}`)
			.join('');
	const pct = (v: number, d = 1) => `${(100 * v).toFixed(d)}%`;
	const sgn = (v: number, d = 3) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
</script>

<svelte:head>
	<title>Payment networks · phifa</title>
	<meta
		name="description"
		content="Study 4: does the topology of a Bitcoin transaction's neighbourhood help to detect illicit payments? Flag-complex persistence of ego networks, computed live in the browser, against random forests, boosting and graph neural networks on the Elliptic data."
	/>
</svelte:head>

<section class="plate page-head">
	<p class="eyebrow"><Icon icon={NetworkIcon} size={15} />Study 4 · Payment networks</p>
	<h1>The topology of a payment network</h1>
	<p class="lede">
		On returns and ratios, topology only ever saw geometry. A payment graph is different: a cycle is
		money that splits and meets again. If topology earns its keep anywhere in finance, it should be
		here. We take the {E.n_labelled.toLocaleString()} labelled Bitcoin transactions of the Elliptic data,
		describe the neighbourhood of each by its cycles and its persistent homology, and ask whether that
		helps to find the {E.n_illicit.toLocaleString()} illicit ones in the future.
	</p>
</section>

<section class="plate verdict panel">
	<div>
		<span class="stat">{sgn(dTopo.mean)}</span>
		<span class="stat-label">
			change in average precision from adding ego-network topology to the best feature set (95%
			interval {sgn(dTopo.lo)} to {sgn(dTopo.hi)}, test steps resampled)
		</span>
	</div>
	<div>
		<span class="stat">{cyc.ratio_obs_to_null.toFixed(2)}×</span>
		<span class="stat-label">
			illicit transactions near a cycle, relative to random labelling within the same time step,
			degree and neighbourhood size: illicit payments sit near fewer cycles, though not on fewer
		</span>
	</div>
	<div>
		<span class="stat">{S.hgb['AF+graph+agg'].ap.toFixed(3)}</span>
		<span class="stat-label">
			average precision of boosting on all features plus plain neighbour averages, against
			{S.graph.GCN.ap.toFixed(3)} for a graph convolutional network
		</span>
	</div>
</section>

{#if !ego || !ph}
	<p class="plate faint ui">Loading transaction neighbourhoods…</p>
{:else}
	<section class="wide lab panel">
		<div class="g">
			<EgoGraph
				cls={ego.cls}
				hop={ego.hop}
				edges={ego.edges}
				{t}
				alive={alive.map((p) => p.edge ?? [0, 0])}
				width={640}
				height={470}
			/>
			<div class="g-key ui">
				<span><i class="nd" style:background="var(--rose)"></i>illicit</span>
				<span><i class="nd" style:background="var(--teal)"></i>licit</span>
				<span><i class="nd" style:background="var(--ink-ghost)"></i>unlabelled</span>
				<span><i class="ln"></i>edge whose loop is open at this scale</span>
			</div>
			<div class="scale ui">
				<label class="control">
					<span>Filtration scale <span class="faint">(feature distance)</span></span>
					<span class="val">≤ {t.toFixed(2)}</span>
					<!-- the slider spans the barcode's axis from 0 to the largest edge, so the thumb
					     sits right above the gold line it moves -->
					<span class="on-axis">
						<Slider min={0} max={1} step={0.005} bind:value={frac} label="Filtration scale" />
					</span>
				</label>
				<Barcode
					h0={ph.h0}
					h1={ph.h1}
					eps={t}
					max={wmax * 1.05}
					width={600}
					essential
					title="Barcode of the neighbourhood"
				/>
			</div>
		</div>
		<aside class="side ui">
			<fieldset class="group">
				<legend class="side-label">Show a test-period transaction</legend>
				{#each GROUPS as g (g.k)}
					<label class="opt" class:on={group === g.k}>
						<input
							type="radio"
							name="group"
							value={g.k}
							bind:group
							onchange={() => {
								idx = 0;
								frac = 1;
							}}
						/>
						<span>{g.t}</span>
					</label>
				{/each}
				<p class="note">
					<button class="btn btn-sm" onclick={() => ((idx += 1), (frac = 1))}>
						Next example<Icon icon={ChevronRightIcon} size={13} />
					</button>
					<span class="faint tiny">
						{(idx % Math.max(1, members.length)) + 1} of {members.length}
					</span>
				</p>
			</fieldset>
			<div class="group readout">
				<div class="kv"><span>transaction</span><b>#{ego.tx} · step {ego.step}</b></div>
				<div class="kv"><span>nodes · edges</span><b>{ego.cls.length} · {ego.edges.length}</b></div>
				<div class="kv"><span>edges present at this scale</span><b>{edgesOn}</b></div>
				<div class="kv"><span>cycle rank of the neighbourhood</span><b>{ego.cycle_rank}</b></div>
				<div class="kv"><span>H₁ classes alive at this scale</span><b>{alive.length}</b></div>
				<div class="kv"><span>cycles no triangle fills</span><b>{essential}</b></div>
				<div class="kv">
					<span>computed in your browser</span><b>{ph.stats.ms.toFixed(1)} ms</b>
				</div>
			</div>
			<p class="faint tiny hint">
				The gold ring is the transaction itself; arrows are payment flows. Each edge enters the
				filtration at the distance between the two transactions’ features, and gold edges close a
				loop that is still open at the current scale. In the barcode, H₁ is rose and H₀ teal; dashed
				bars never close.
			</p>
		</aside>
	</section>
{/if}

<section class="prose">
	<h2>The data</h2>
	<p>
		The Elliptic data set, released by Weber and co-authors in 2019, is a graph of 203,769 Bitcoin
		transactions and 234,355 payment flows in 49 time steps about two weeks apart. Each transaction
		has 166 anonymised features: 93 describe the transaction itself and 72 were aggregated by
		Elliptic over its immediate neighbours. {E.n_illicit.toLocaleString()} transactions are labelled illicit
		(scams, malware, ransomware, Ponzi schemes) and {(E.n_labelled - E.n_illicit).toLocaleString()} licit;
		the rest are unknown. We use the standard temporal split: train on steps 1–34, test on steps 35–49
		({E.n_test.toLocaleString()} labelled transactions, {E.n_test_illicit.toLocaleString()} illicit).
		A Bitcoin transaction can only spend the outputs of earlier ones, so money never flows in a circle
		here: we checked that the directed graph has no cycles at all. Every cycle in it is a place where
		funds split and later merge again.
	</p>

	<h2>What we computed</h2>
	<p>
		For every labelled transaction we built its two-hop neighbourhood and described it in four ways,
		without looking at any label: ordinary graph statistics (degrees, neighbourhood size and
		density, triangles, clustering); its <em>topology</em> (the number of independent cycles, and the
		persistent homology of the neighbourhood’s flag complex when each payment edge enters at the distance
		between the two transactions’ features, which is what the panel above draws); the point-cloud persistence
		that Studies 2 and 3 used; and plain averages of the neighbours’ features. Then we trained random
		forests and gradient boosting on nested combinations, and compared them with two graph neural networks
		trained on the whole graph.
	</p>

	<h2>Does topology help?</h2>
	<figure class="chart" bind:clientWidth={bw}>
		<svg
			viewBox="0 0 {BW} {bH}"
			width={BW}
			height={bH}
			role="img"
			aria-label="Average precision by feature set"
		>
			{#each SETS as s, i (s.k)}
				{@const y = barY(i)}
				<text
					x={stacked ? 0 : bx0 - 8}
					y={stacked ? y - 4 : y + 12}
					text-anchor={stacked ? 'start' : 'end'}
					class="bar-label"
				>
					{s.t}
				</text>
				<rect
					x={bx0}
					{y}
					width={(S.rf[s.k].ap / apMax) * bLen}
					height="7.5"
					rx="1"
					fill="var(--gold)"
					opacity="0.8"
				/>
				<rect
					x={bx0}
					y={y + 9}
					width={(S.hgb[s.k].ap / apMax) * bLen}
					height="7.5"
					rx="1"
					fill="var(--blue)"
					opacity="0.85"
				/>
				<text
					x={bx0 + 5 + (Math.max(S.rf[s.k].ap, S.hgb[s.k].ap) / apMax) * bLen}
					y={y + 13}
					class="num"
				>
					{S.hgb[s.k].ap.toFixed(3)}
				</text>
			{/each}
			{#each [['GCN', 'var(--rose)'], ['SGC', 'var(--violet)']] as [k, c] (k)}
				{@const gx = bx0 + (S.graph[k].ap / apMax) * bLen}
				{#if stacked}
					<!-- across the bars only, so the labels above them stay clear -->
					{#each SETS as s, i (s.k)}
						<line
							x1={gx}
							x2={gx}
							y1={barY(i) - 2}
							y2={barY(i) + 19}
							stroke={c}
							stroke-dasharray="3 3"
						/>
					{/each}
				{:else}
					<line
						x1={gx}
						x2={gx}
						y1="4"
						y2={8 + SETS.length * rowH}
						stroke={c}
						stroke-dasharray="3 3"
					/>
				{/if}
				<text x={gx} y={8 + SETS.length * rowH + 15} text-anchor="middle" class="num" fill={c}>
					{k}
					{S.graph[k].ap.toFixed(3)}
				</text>
			{/each}
		</svg>
		<figcaption class="figure-caption">
			Average precision for the illicit class on test steps 35–49: random forest (gold) and gradient
			boosting (blue, value shown), with the two graph neural networks as dashed lines.
		</figcaption>
	</figure>
	<p>
		The pattern is the one Studies 2 and 3 found on tables. Neighbourhood information helps when it
		is the neighbours’ <em>features</em>: averaging them over in-, out- and two-hop neighbours
		raises the boosting model’s average precision by {sgn(dAgg.mean)} (interval {sgn(dAgg.lo)} to {sgn(
			dAgg.hi
		)}). The neighbourhood’s <em>shape</em> does not: adding cycle ranks and flag-complex
		persistence on top changes it by {sgn(dTopo.mean)} ({sgn(dTopo.lo)} to {sgn(dTopo.hi)}), and
		topology alone reaches an average precision of {S.hgb.topo.ap.toFixed(3)}, against {S.hgb.graph.ap.toFixed(
			3
		)} for ordinary graph statistics. That signal is real, but the transaction’s own features already
		carry it. Cycles point the other way from the usual story: {pct(cyc.share_labelled_in_cycle)} of labelled
		transactions have one within two hops, and their illicit rate is {pct(cyc.illicit_rate_cyclic)} against
		{pct(cyc.illicit_rate_acyclic)} for the rest. Part of that gap comes from the time step, degree and
		neighbourhood size, but not all: holding all three fixed, illicit transactions sit near a cycle
		{cyc.ratio_obs_to_null.toFixed(2)} times as often as random labelling would put them there (permutation
		p = {Math.min(cyc.p_low, cyc.p_high).toFixed(4)}).
	</p>

	<h2>And over time?</h2>
	<figure class="chart" bind:clientWidth={lw}>
		<svg
			viewBox="0 0 {W} {H}"
			width={W}
			height={H}
			role="img"
			aria-label="Illicit F1 by test time step"
		>
			{#each [0, 0.25, 0.5, 0.75, 1] as v (v)}
				<line x1={mg.l} x2={W - mg.r} y1={sy(v)} y2={sy(v)} stroke="var(--line-faint)" />
				<text x={mg.l - 6} y={sy(v) + 3} text-anchor="end" class="num">{v}</text>
			{/each}
			{#each [35, 39, 43, 47] as s (s)}
				<text x={sx(s)} y={H - 8} text-anchor="middle" class="num">{s}</text>
			{/each}
			<line
				x1={sx(42.5)}
				x2={sx(42.5)}
				y1={mg.t}
				y2={H - mg.b}
				stroke="var(--ink-faint)"
				stroke-dasharray="3 3"
			/>
			<text x={sx(42.5) + 5} y={mg.t + 9} class="num">dark-market shutdown</text>
			{#each LINES as l (l.t)}
				<path
					d={path(l.m, l.f)}
					fill="none"
					stroke={l.c}
					stroke-width="1.5"
					stroke-linejoin="round"
					stroke-linecap="round"
				/>
			{/each}
		</svg>
		<figcaption class="figure-caption">
			F1 score of the illicit class by test time step.
			{#each LINES as l, i (l.t)}<span style:color={l.c}>{l.t}</span>{i < LINES.length - 1
					? ', '
					: '.'}{/each}
			Every model shown fails after the shutdown at step 43, topology included.
		</figcaption>
	</figure>

	<h2>Reading</h2>
	<p>
		Relational data were supposed to be where topology wins. On the standard public benchmark of
		labelled transactions, the cycles and persistent homology of a transaction’s neighbourhood add
		nothing that its own features and its neighbours’ averages do not already carry (on their own
		they mostly measure the distances along the neighbourhood’s edges), a tree ensemble beats a
		graph convolutional network, and topology does not rescue detection after the dark market
		closes. This does not close the question everywhere. Bitcoin’s transaction graph cannot contain
		money that returns to its origin, so account-based payment networks and ledgers, where
		round-tripping is a directed cycle, remain the natural next test, as does persistence across
		time steps. But “the data are relational” is not, by itself, a reason to expect topology to
		help. See the <a href={resolve('/paper')}>paper</a> for the full design and the intervals.
	</p>
</section>

<style>
	.g {
		display: grid;
		gap: 0.6rem;
		align-content: center;
		min-width: 0;
	}
	.g :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
	.g-key {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.35rem 1.1rem;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.g-key span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.g-key .nd {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
	.g-key .ln {
		width: 16px;
		height: 2px;
		border-radius: 1px;
		background: var(--gold-bright);
	}
	.note {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.scale {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.6rem;
		padding-top: 1rem;
		border-top: 1px solid var(--line-faint);
	}
	/* Barcode margins are 26 px left and 8 px right, and its axis runs to 1.05 × the largest
	   edge; the slider's thumb centre travels from 0 to that edge on the same axis. */
	.on-axis {
		grid-column: 1 / -1;
		display: block;
		margin-left: calc(26px - 7.5px);
		width: calc((100% - 34px) / 1.05 + 15px);
	}
	.chart {
		margin: 1.4rem 0 1.8rem;
	}
	.chart svg {
		display: block;
		overflow: visible;
	}
	svg .bar-label {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	svg .num {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
</style>
