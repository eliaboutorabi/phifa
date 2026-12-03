<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { NetworkIcon, ChevronRightIcon } from '#lib/icons.js';
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import EgoGraph from '#lib/components/EgoGraph.svelte';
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
	const W = 620,
		H = 230,
		mg = { l: 36, r: 12, t: 10, b: 26 };
	const sx = (s: number) => mg.l + ((s - 35) / 14) * (W - mg.l - mg.r);
	const sy = (v: number) => mg.t + (1 - v) * (H - mg.t - mg.b);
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

<section class="plate head">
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
		</div>
		<aside class="side ui">
			<fieldset class="colour">
				<legend>Show a test-period transaction</legend>
				{#each GROUPS as g (g.k)}
					<label class:on={group === g.k}>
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
						{g.t}
					</label>
				{/each}
				<button class="btn tiny-btn" onclick={() => ((idx += 1), (frac = 1))}>
					Next example<Icon icon={ChevronRightIcon} size={13} />
				</button>
			</fieldset>
			<label class="control">
				<span>filtration: edges with feature distance ≤ {t.toFixed(2)}</span>
				<input type="range" min="0" max="1" step="0.005" bind:value={frac} />
			</label>
			<Barcode
				h0={ph.h0}
				h1={ph.h1}
				eps={t}
				max={wmax * 1.05}
				width={300}
				essential
				title="Barcode"
			/>
			<div class="kv"><span>transaction</span><b>#{ego.tx}, step {ego.step}</b></div>
			<div class="kv"><span>nodes, edges</span><b>{ego.cls.length}, {ego.edges.length}</b></div>
			<div class="kv"><span>edges present at this scale</span><b>{edgesOn}</b></div>
			<div class="kv"><span>cycle rank of the neighbourhood</span><b>{ego.cycle_rank}</b></div>
			<div class="kv"><span>H₁ classes alive at this scale</span><b>{alive.length}</b></div>
			<div class="kv"><span>cycles no triangle fills</span><b>{essential}</b></div>
			<div class="kv">
				<span>persistence computed in your browser</span><b>{ph.stats.ms.toFixed(1)} ms</b>
			</div>
			<p class="faint tiny">
				Centre (gold ring): the transaction. <span class="rose">Rose</span>: illicit,
				<span class="teal">teal</span>: licit, grey: unlabelled. Arrows are payment flows. Each edge
				enters the filtration at the distance between the two transactions' features; gold edges
				create a loop that is still open at the current scale. Dashed bars in the barcode never
				close.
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
		persistent homology of the neighbourhood's flag complex when each payment edge enters at the distance
		between the two transactions' features, which is what the panel above draws); the point-cloud persistence
		that Studies 2 and 3 used; and plain averages of the neighbours' features. Then we trained random
		forests and gradient boosting on nested combinations, and compared them with two graph neural networks
		trained on the whole graph.
	</p>

	<h2>Does topology help?</h2>
	<figure>
		<svg
			viewBox="0 0 640 {SETS.length * 22 + 34}"
			width="100%"
			role="img"
			aria-label="Average precision by feature set"
		>
			{#each SETS as s, i (s.k)}
				{@const y = 8 + i * 22}
				<text x="250" y={y + 12} text-anchor="end" class="lab">{s.t}</text>
				<rect
					x="258"
					{y}
					width={(S.rf[s.k].ap / apMax) * 360}
					height="8"
					fill="var(--gold)"
					opacity="0.8"
				/>
				<rect
					x="258"
					y={y + 9}
					width={(S.hgb[s.k].ap / apMax) * 360}
					height="8"
					fill="var(--blue)"
					opacity="0.85"
				/>
				<text
					x={262 + (Math.max(S.rf[s.k].ap, S.hgb[s.k].ap) / apMax) * 360}
					y={y + 13}
					class="num"
				>
					{S.hgb[s.k].ap.toFixed(3)}
				</text>
			{/each}
			{#each [['GCN', 'var(--rose)'], ['SGC', 'var(--violet)']] as [k, c] (k)}
				<line
					x1={258 + (S.graph[k].ap / apMax) * 360}
					x2={258 + (S.graph[k].ap / apMax) * 360}
					y1="4"
					y2={SETS.length * 22 + 8}
					stroke={c}
					stroke-dasharray="3 3"
				/>
				<text
					x={258 + (S.graph[k].ap / apMax) * 360}
					y={SETS.length * 22 + 22}
					text-anchor="middle"
					class="num"
					fill={c}
				>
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
		is the neighbours' <em>features</em>: averaging them over in-, out- and two-hop neighbours
		raises the boosting model's average precision by {sgn(dAgg.mean)} (interval {sgn(dAgg.lo)} to {sgn(
			dAgg.hi
		)}). The neighbourhood's <em>shape</em> does not: adding cycle ranks and flag-complex
		persistence on top changes it by {sgn(dTopo.mean)} ({sgn(dTopo.lo)} to {sgn(dTopo.hi)}), and
		topology alone reaches an average precision of {S.hgb.topo.ap.toFixed(3)}, against {S.hgb.graph.ap.toFixed(
			3
		)} for ordinary graph statistics. That signal is real, but the transaction's own features already
		carry it. Cycles point the other way from the usual story: {pct(cyc.share_labelled_in_cycle)} of labelled
		transactions have one within two hops, and their illicit rate is {pct(cyc.illicit_rate_cyclic)} against
		{pct(cyc.illicit_rate_acyclic)} for the rest. Part of that gap comes from the time step, degree and
		neighbourhood size, but not all: holding all three fixed, illicit transactions sit near a cycle
		{cyc.ratio_obs_to_null.toFixed(2)} times as often as random labelling would put them there (permutation
		p = {Math.min(cyc.p_low, cyc.p_high).toFixed(4)}).
	</p>

	<h2>And over time?</h2>
	<figure>
		<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="Illicit F1 by test time step">
			{#each [0, 0.25, 0.5, 0.75, 1] as v (v)}
				<line x1={mg.l} x2={W - mg.r} y1={sy(v)} y2={sy(v)} stroke="var(--line)" />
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
			<text x={sx(42.6)} y={mg.t + 10} class="num">dark-market shutdown</text>
			{#each LINES as l (l.t)}
				<path d={path(l.m, l.f)} fill="none" stroke={l.c} stroke-width="1.6" />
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
		labelled transactions, the cycles and persistent homology of a transaction's neighbourhood add
		nothing that its own features and its neighbours' averages do not already carry (on their own
		they mostly measure the distances along the neighbourhood's edges), a tree ensemble
		beats a graph convolutional network, and topology does not rescue detection after the dark
		market closes. This does not close the question everywhere. Bitcoin's transaction graph cannot
		contain money that returns to its origin, so account-based payment networks and ledgers, where
		round-tripping is a directed cycle, remain the natural next test, as does persistence across
		time steps. But "the data are relational" is not, by itself, a reason to expect topology to
		help. See the <a href={resolve('/paper')}>paper</a> for the full design and the intervals.
	</p>
</section>

<style>
	.head h1 {
		margin-bottom: 0.4rem;
	}
	.verdict {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 1.2rem;
		padding: 1.2rem 1.4rem;
		margin-block: 1.4rem 2rem;
	}
	.verdict div {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.lab {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 19rem;
		gap: 1.2rem;
		padding: 1rem;
		margin-bottom: 2rem;
	}
	@media (max-width: 900px) {
		.lab {
			grid-template-columns: 1fr;
		}
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		font-size: 0.82rem;
	}
	.colour {
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 0.5rem 0.7rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.colour label {
		cursor: pointer;
		color: var(--ink-dim);
	}
	.colour label.on {
		color: var(--gold-bright);
	}
	.colour input {
		margin-right: 0.35rem;
	}
	.kv {
		display: flex;
		justify-content: space-between;
		gap: 0.6rem;
		border-bottom: 1px solid var(--line);
		padding-bottom: 0.2rem;
	}
	.kv span {
		color: var(--ink-faint);
	}
	.tiny {
		font-size: 0.74rem;
		line-height: 1.45;
	}
	.tiny-btn {
		margin-top: 0.3rem;
		align-self: flex-start;
		font-size: 0.75rem;
		padding: 0.2rem 0.6rem;
	}
	.rose {
		color: var(--rose);
	}
	.teal {
		color: var(--teal);
	}
	svg .lab {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	svg .num {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
	}
	figure {
		margin: 1.2rem 0 1.6rem;
	}
</style>
