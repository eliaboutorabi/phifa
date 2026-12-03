<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { LaunderingIcon, ShuffleIcon } from '#lib/icons.js';
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { resolve } from '$app/paths';
	import Slider from '#lib/components/Slider.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import RingGraph from '#lib/components/RingGraph.svelte';
	import DetectChart from '#lib/components/DetectChart.svelte';
	import {
		LENGTHS,
		makeEconomy,
		plant,
		rates,
		sweepOne,
		type Detector,
		type Kind,
		type SweepRow,
		type TKind
	} from '#lib/aml/world.js';
	import { quantile } from '#lib/aml/flow.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tx = $derived(data.tx);
	const aml = $derived(data.aml);
	const V = $derived(data.verify);
	const P = $derived(data.protocol);

	// ------------------------------------------------------------------ playground
	const DET: { k: Detector; t: string; short: string; c: string; d: string }[] = [
		{
			k: 'exact',
			t: 'Exact cycles ≤ 5',
			short: 'Cycles ≤ 5',
			c: 'var(--amber)',
			d: 'a simple directed cycle of at most five transfers runs through it'
		},
		{
			k: 'scc',
			t: 'Strongly connected',
			short: 'SCC',
			c: 'var(--teal)',
			d: 'payer and payee lie on a common directed cycle of any length'
		},
		{
			k: 'hodge',
			t: 'Hodge flow',
			short: 'Hodge',
			c: 'var(--violet)',
			d: 'less of its flow runs downhill than for 95% of ordinary transfers'
		}
	];
	const colourOf = (k: Detector) => DET.find((d) => d.k === k)!.c;

	let seed = $state(8);
	let length = $state(6);
	let mules = $state(0);
	let closes = $state<'in' | 'out'>('in');
	let detector = $state<Detector>('exact');
	let hovered = $state<number | null>(null);

	// the economy is laid out in a box that suits the width of the graph's column
	let gw = $state(0);
	const narrow = $derived(gw > 0 && gw < 520);
	const BOX = $derived(narrow ? { w: 480, h: 500 } : { w: 680, h: 430 });
	const eco = $derived(makeEconomy(seed, BOX.w, BOX.h));
	const scene = $derived(plant(eco, { length, mules, closed: closes === 'in' }));
	const R = $derived(rates(scene));

	const ringIdx = $derived(scene.transfers.flatMap((_, i) => (scene.ring[i] ? [i] : [])));
	const ringRet = $derived(ringIdx.length ? scene.F.ret[ringIdx[0]] : 0);
	const med = $derived.by(() => {
		const r: number[] = [],
			o: number[] = [];
		scene.transfers.forEach((_, i) => (scene.ring[i] ? r : o).push(scene.F.hodge.grad[i]));
		return { ring: quantile(r, 0.5), ordinary: quantile(o, 0.5) };
	});

	// names for the inspector
	const NAMES: Record<Kind, string> = {
		employer: 'employer',
		shop: 'shop',
		supplier: 'supplier',
		person: 'person',
		mule: 'pass-through'
	};
	const TK: Record<TKind, string> = {
		wage: 'Wage',
		purchase: 'Purchase',
		supply: 'Supplier bill',
		friend: 'Transfer to a friend',
		payback: 'Paid back',
		ring: 'Ring transfer'
	};
	const label = $derived.by(() => {
		const seen: Partial<Record<Kind, number>> = {};
		return scene.accounts.map(
			(a) => `${NAMES[a.kind]} ${(seen[a.kind] = (seen[a.kind] ?? 0) + 1)}`
		);
	});
	const insp = $derived.by(() => {
		if (hovered == null || hovered >= scene.transfers.length) return null;
		const i = hovered,
			t = scene.transfers[i],
			F = scene.F;
		return {
			kind: TK[t.kind],
			ring: scene.ring[i] === 1,
			from: label[t.s],
			to: label[t.d],
			amt: Math.round(t.amt).toLocaleString('en-GB'),
			cyc: F.cyc[i],
			scc: F.sccSame[i] ? F.sccSize[i] : 0,
			ret: F.ret[i],
			grad: F.hodge.grad[i],
			flags: DET.filter((d) => scene.flags[d.k][i])
		};
	});

	// the live sweep: one ring length per animation frame, so the controls never wait for it
	let sweepRows = $state<SweepRow[]>([]);
	let sweeping = $state(false);
	$effect(() => {
		const e = eco,
			m = mules,
			c = closes === 'in';
		let i = 0,
			raf = 0;
		const rows = untrack(() => sweepRows.slice());
		sweeping = true;
		const step = () => {
			const L = LENGTHS[i];
			const r = sweepOne(e, L, m, c);
			const j = rows.findIndex((x) => x.L === L);
			if (j >= 0) rows[j] = r;
			else rows.push(r);
			sweepRows = rows.slice();
			i++;
			if (i < LENGTHS.length) raf = requestAnimationFrame(step);
			else sweeping = false;
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
	});

	const MULES = [
		{ value: 0, label: 'None' },
		{ value: 1, label: 'One' },
		{ value: 2, label: 'Two' }
	];
	const CLOSES = [
		{ value: 'in', label: 'Inside the window' },
		{ value: 'out', label: 'After it' }
	] as const;

	// ------------------------------------------------------------------ results
	const sgn = (v: number, d = 3) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
	const num = (v: number, d = 3) => (v < 0 ? `−${Math.abs(v).toFixed(d)}` : v.toFixed(d));
	const iv = (e: { lo: number; hi: number }, d = 3) => `${num(e.lo, d)} to ${num(e.hi, d)}`;
	const pct = (v: number, d = 0) => `${(100 * v).toFixed(d)}%`;
	const int = (v: number) => v.toLocaleString('en-GB');

	const SETS = [
		{ k: '+FLOW', t: 'base (raw, degree, flow)' },
		{ k: '+CYC', t: 'base + exact cycles' },
		{ k: '+TOPO', t: 'base + topology' },
		{ k: '+CYC+TOPO', t: 'base + both' }
	] as const;
	const DS = $derived([
		{ k: 'tx', t: 'TransXion', c: 'var(--blue)', d: tx },
		{ k: 'aml', t: 'AMLworld', c: 'var(--gold)', d: aml }
	]);

	// figure 1: average precision by feature set, clean test period or with pass-through accounts
	let view = $state<'clean' | 'mule'>('clean');
	const mix = new Tween(0, { duration: 520, easing: cubicOut });
	$effect(() => {
		mix.target = view === 'mule' ? 1 : 0;
	});
	let w1 = $state(0);
	const W1 = $derived(w1 > 0 ? w1 : 640);
	const stack1 = $derived(W1 < 520);
	const m1 = $derived({ l: stack1 ? 8 : 168, r: 14, t: 6, b: 36 });
	const row1 = $derived(stack1 ? 50 : 38);
	const H1 = $derived(m1.t + SETS.length * row1 + m1.b);
	// axis from the intervals of both views, to the nearest tenth
	const AP = $derived.by(() => {
		const fits = DS.flatMap((ds) => SETS.flatMap((s) => [ds.d.ladder[s.k], ds.d.stress[s.k]]));
		return [
			Math.floor(Math.min(...fits.map((f) => f.lo)) * 10) / 10,
			Math.ceil(Math.max(...fits.map((f) => f.hi)) * 10) / 10
		];
	});
	const x1 = (v: number) => m1.l + ((v - AP[0]) / (AP[1] - AP[0])) * (W1 - m1.l - m1.r);
	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
	const apTicks = $derived(
		Array.from({ length: Math.round((AP[1] - AP[0]) * 10) + 1 }, (_, i) => AP[0] + i / 10)
	);

	// figure 2: gain over the base, by stratum
	const GAINS = [
		{ k: '+CYC', t: 'exact cycles', shape: 'circle' },
		{ k: '+TOPO', t: 'topology', shape: 'square' },
		{ k: '+CYC+TOPO', t: 'both', shape: 'triangle' }
	] as const;
	const STRATA = $derived([
		{ t: 'TransXion, on a directed cycle', ds: DS[0], s: tx.strata.cyclic, fill: true },
		{ t: 'TransXion, not on a cycle', ds: DS[0], s: tx.strata.acyclic, fill: false },
		{ t: 'AMLworld, on a directed cycle', ds: DS[1], s: aml.strata.cyclic, fill: true },
		{ t: 'AMLworld, not on a cycle', ds: DS[1], s: aml.strata.acyclic, fill: false }
	]);
	let w2 = $state(0);
	const W2 = $derived(w2 > 0 ? w2 : 640);
	const stack2 = $derived(W2 < 520);
	const m2 = $derived({ l: stack2 ? 8 : 196, r: 14, t: 6, b: 36 });
	const row2 = $derived(stack2 ? 62 : 46);
	const H2 = $derived(m2.t + STRATA.length * row2 + m2.b);
	const G = [-0.1, 0.4];
	const x2 = (v: number) => m2.l + ((v - G[0]) / (G[1] - G[0])) * (W2 - m2.l - m2.r);
	const gTicks = [-0.1, 0, 0.1, 0.2, 0.3, 0.4];
	const mark = (shape: string, x: number, y: number, r = 3.6) =>
		shape === 'circle'
			? `M${x - r},${y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`
			: shape === 'square'
				? `M${x - r * 0.9},${y - r * 0.9}h${1.8 * r}v${1.8 * r}h${-1.8 * r}Z`
				: `M${x},${y - r * 1.1}L${x + r * 1.05},${y + r * 0.8}L${x - r * 1.05},${y + r * 0.8}Z`;

	// figure 3: the paper's positive control
	const PLANTED = [
		{ k: 'scc', t: 'strongly connected', c: 'var(--teal)' },
		{ k: 'exact', t: 'exact cycle ≤ 5', c: 'var(--amber)', w: 2.6 },
		{ k: 'temporal', t: 'exact cycle in time order', c: 'var(--rose)', dash: true, w: 1.3 },
		{ k: 'hodge', t: 'Hodge gradient share below 5th pct.', c: 'var(--violet)' }
	];
	const LIVE = DET.map((d) => ({ k: d.k, t: d.t, c: d.c }));
	const ringGrad = $derived({
		lo: Math.min(...V.planted.rows.filter((r) => r.L >= 3).map((r) => r.gradMedian)),
		hi: Math.max(...V.planted.rows.filter((r) => r.L >= 3).map((r) => r.gradMedian))
	});
	const ringAuc = $derived({
		lo: Math.min(...V.planted.rows.filter((r) => r.L >= 3).map((r) => r.auc)),
		hi: Math.max(...V.planted.rows.filter((r) => r.L >= 3).map((r) => r.auc))
	});
</script>

<svelte:head>
	<title>Laundering rings · phifa</title>
	<meta
		name="description"
		content="Study 5: does topology help to find money that goes round? Hodge flow, strongly connected components and exact cycle counts on two labelled anti-money-laundering benchmarks, with a playground that plants a laundering ring in a payment graph in your browser."
	/>
</svelte:head>

<section class="plate page-head">
	<p class="eyebrow"><Icon icon={LaunderingIcon} size={15} />Study 5 · Laundering rings</p>
	<h1>Money that comes back</h1>
	<p class="lede">
		In the Bitcoin graph of Study 4 every payment spends an earlier one, so money never comes back
		to a transaction it left. Between bank accounts it can, and round-tripping, money sent round a
		ring of accounts back to its source, is the scheme that motivates most topological approaches to
		anti-money laundering. We test it on the two public benchmarks that label laundering transfer by
		transfer, TransXion and IBM’s AMLworld, give topology every chance, and ask what it adds to the
		features a bank already has.
	</p>
</section>

<section class="plate verdict panel">
	<div>
		<span class="stat">{sgn(aml.strata.cyclic.gain['+TOPO'].d)}</span>
		<span class="stat-label">
			average precision that topology adds on AMLworld’s laundering that goes round (interval {iv(
				aml.strata.cyclic.gain['+TOPO']
			)}); on TransXion {sgn(tx.strata.cyclic.gain['+TOPO'].d)} ({iv(
				tx.strata.cyclic.gain['+TOPO']
			)})
		</span>
	</div>
	<div>
		<span class="stat">{sgn(aml.gain['+TOPO'].d)}</span>
		<span class="stat-label">
			over all of AMLworld’s laundering, most of which does not go round ({iv(aml.gain['+TOPO'])});
			on TransXion {sgn(tx.gain['+TOPO'].d)}, an interval of {iv(tx.gain['+TOPO'])} that includes zero
		</span>
	</div>
	<div>
		<span class="stat">{sgn(aml.stressGain['+TOPO'].d)}</span>
		<span class="stat-label">
			left to topology on AMLworld when every laundering transfer passes through an extra account,
			while exact cycle counts turn into a loss of {num(-aml.stressGain['+CYC'].d)}
		</span>
	</div>
</section>

<section class="wide lab panel">
	<div class="g" bind:clientWidth={gw}>
		<RingGraph
			{scene}
			{detector}
			width={BOX.w}
			height={BOX.h}
			colour={colourOf(detector)}
			bind:hovered
		/>
		<div class="g-key ui">
			<span><i class="nd member"></i>ring account</span>
			{#if mules}<span><i class="nd mule"></i>pass-through</span>{/if}
			<span><i class="ln seen"></i>ring transfer, flagged</span>
			<span><i class="ln missed"></i>missed</span>
			<span><i class="ln" style:background={colourOf(detector)}></i>ordinary, flagged</span>
		</div>
		<p class="insp ui" aria-live="polite">
			{#if insp}
				<b class:rose={insp.ring}>{insp.kind}</b>
				<span>{insp.from} → {insp.to}</span><span>{insp.amt}</span>
				<span>cycles ≤ 5: <b>{insp.cyc}</b></span>
				<span>common cycle: <b>{insp.scc ? `yes, ${insp.scc} accounts` : 'no'}</b></span>
				{#if insp.ret}<span>returns in <b>{insp.ret}</b></span>{/if}
				<span>share downhill: <b>{insp.grad.toFixed(2)}</b></span>
				<span>
					flagged by:
					{#if insp.flags.length}
						{#each insp.flags as f, j (f.k)}<b style:color={f.c}>{f.short}</b>{j <
							insp.flags.length - 1
								? ', '
								: ''}{/each}
					{:else}
						<b>none</b>
					{/if}
				</span>
			{:else}
				<span class="faint">
					Point at a transfer to read its features. Grey lines are wages, purchases, bills and
					transfers between friends; circles with a rim are employers, shops and suppliers.
				</span>
			{/if}
		</p>
	</div>
	<aside class="side ui">
		<div class="group">
			<p class="side-label">Plant a ring</p>
			<label class="control">
				<span>Accounts in the ring</span>
				<span class="val">{length}</span>
				<Slider min={2} max={12} step={1} bind:value={length} label="Accounts in the ring" />
			</label>
			<div class="seg-control">
				<span>Pass-through accounts in every hop</span>
				<Segmented options={MULES} bind:value={mules} size="sm" label="Pass-through accounts" />
			</div>
			<div class="seg-control">
				<span>The last transfer falls</span>
				<Segmented options={CLOSES} bind:value={closes} size="sm" label="Last transfer" />
			</div>
		</div>
		<div class="group">
			<p class="side-label">Detectors <span class="nocaps faint">· pick one to colour</span></p>
			<div class="det" role="radiogroup" aria-label="Colour the graph by detector">
				<div class="det-head"><span></span><span>ring</span><span>ordinary</span></div>
				{#each DET as d (d.k)}
					<button
						type="button"
						role="radio"
						aria-checked={detector === d.k}
						class="det-row"
						class:on={detector === d.k}
						title={`Flags a transfer when ${d.d}`}
						onclick={() => (detector = d.k)}
					>
						<span class="det-name"><i style:background={d.c}></i>{d.t}</span>
						<b>{Math.round(R.ring[d.k] * R.nRing)}/{R.nRing}</b>
						<b class="o">{pct(R.ordinary[d.k], 1)}</b>
					</button>
				{/each}
			</div>
			<p class="faint tiny det-def">
				{DET.find((d) => d.k === detector)!.t}: flags a transfer when {DET.find(
					(d) => d.k === detector
				)!.d}.
			</p>
		</div>
		<div class="group readout">
			<div class="kv"><span>transfers in the ring</span><b>{R.nRing}</b></div>
			<div class="kv">
				<span>shortest way back round</span><b>{ringRet ? `${ringRet} transfers` : 'none'}</b>
			</div>
			<div class="kv">
				<span>median downhill share, ring</span><b>{med.ring.toFixed(2)}</b>
			</div>
			<div class="kv">
				<span>median downhill share, ordinary</span><b>{med.ordinary.toFixed(2)}</b>
			</div>
			<div class="kv">
				<span>independent cycles in the window</span><b>{scene.F.hodge.b1}</b>
			</div>
			<div class="kv">
				<span>computed in your browser</span><b>{scene.F.ms.toFixed(1)} ms</b>
			</div>
		</div>
		<p class="note">
			<button class="btn btn-sm" onclick={() => ((seed += 1), (hovered = null))}>
				<Icon icon={ShuffleIcon} size={13} />New economy
			</button>
		</p>
		<p class="faint tiny hint">
			A toy window of {eco.transfers.length} ordinary payments among {eco.accounts.length} accounts. The
			ring is planted as the paper plants its controls: one transfer per hop among accounts that do not
			already deal with each other, the amount shaved by 1% at each hop. The features are computed by
			the same steps as the paper’s, checked against its code.
		</p>
	</aside>
	<div class="sweep">
		<p class="pane-title ui">
			Share of the ring’s transfers each detector flags, by ring size
			<span class="faint">(this economy, {eco.tours.length} ring positions)</span>
		</p>
		<DetectChart
			rows={sweepRows}
			series={LIVE}
			mark={length}
			stale={sweeping}
			height={150}
			label="Share of ring transfers flagged by each detector, by the number of accounts in the ring"
		/>
	</div>
</section>

<section class="prose">
	<h2>What the playground shows</h2>
	<p>
		Exact cycle counts, the features of the strongest published non-neural baseline, enumerate every
		directed cycle through a transfer up to a fixed length, here five. Make the ring six accounts
		long and they no longer see it; keep it at three but put one pass-through account in every hop
		and they lose it too, because the ring is now six transfers long. A <em>
			strongly connected component
		</em>
		is a set of accounts that can all reach each other along payments, so whether payer and payee share
		one asks whether a transfer lies on a directed cycle of any length: it sees every ring, but it also
		flags the ordinary friends who paid each other back. The
		<em>Hodge decomposition</em> splits the flow of money into a part that runs downhill along a potential,
		like wages towards spending and bills towards suppliers, and a part that goes round. A ring has no
		downhill, so almost none of its flow is gradient, whatever its length and however many intermediaries
		it passes through.
	</p>
	<p>
		Leave the ring open, as when its last transfer falls after the window, and the directed
		constructions lose it at once. The Hodge shares often do not: they look for loops without regard
		to direction, and a long chain that passes equal amounts along many hops, between accounts that
		ordinary payments also connect, has little downhill either. The shares measure money that no
		potential explains, which a layering chain can carry as well as a ring.
	</p>

	<h2>The data</h2>
	<p>
		<em>TransXion</em>, published by Chen and co-authors in 2026, is a synthetic benchmark built by
		editing real illicit subgraphs into a simulated population of persons and merchants: {int(tx.n)}
		transfers among {int(tx.accounts)} accounts during 2025, {int(tx.laundering)} of them laundering.
		<em>AMLworld</em>, IBM’s simulator of a financial ecosystem (Altman and co-authors, 2023),
		records each laundering attempt and its typology. We use its HI-Small release up to 11 September
		2022: in its last week the simulator emits mostly laundering ({int(aml.late.laundering)} of {int(
			aml.late.n
		)} transfers), which any feature that sees the density of the graph would detect trivially. That leaves
		{int(aml.n)} transfers among {int(aml.accounts)} accounts, {int(aml.laundering)} of them laundering.
		Both are split in time, 60% for training, 20% for validation and 20% for testing, which hold
		{int(tx.testPos)} and {int(aml.testPos)} laundering transfers.
	</p>

	<h2>What we computed</h2>
	<p>
		Time is cut into blocks of {P.block_hours} hours. A transfer is scored at the end of its block, from
		the graph of the transfers in that block and the two before it, and from degree counts up to the end
		of the block, so nothing is used that a bank would not know when it screens the block. Accounts with
		more than {P.hub_cap} counterparties in a window would connect everything, so they are left out of
		the cycle computations and flagged instead. Every transfer gets a <em>base</em> of raw features
		(amount, currency, format, time), degree counts and flow balance; <em>exact cycles</em>
		(the number of simple directed cycles of length 2 to {P.max_cycle} through it, those that run in time
		order, and parallel paths); and <em>topology</em>: the Hodge shares, the strongly connected
		component of payer and payee, and the return distance, the length of the shortest directed cycle
		through the transfer. Before any model was fitted, {V.tests} unit tests, a brute-force recount of
		{int(V.recount)} transfers and the planted rings below checked the feature code. The playground above
		runs a TypeScript version of the same three constructions, tested against that code.
	</p>
	<p>
		The models are gradient-boosted trees. Single fits of one model varied by as much as the effects
		we measure, so each feature set is a bagged ensemble of four negative samples times three seeds,
		with hyper-parameters chosen on the validation period. Intervals come from a bootstrap of the
		test period that resamples whole laundering schemes ({int(tx.schemes)} and {int(aml.schemes)}),
		so that the transfers of one scheme enter or leave together.
	</p>

	<h2>Does topology help?</h2>
	<figure class="chart" bind:clientWidth={w1}>
		<div class="fig-tools">
			<Segmented
				options={[
					{ value: 'clean', label: 'Test period as recorded' },
					{ value: 'mule', label: 'With pass-through accounts' }
				]}
				bind:value={view}
				size="sm"
				label="Test period"
			/>
		</div>
		<svg
			viewBox="0 0 {W1} {H1}"
			width={W1}
			height={H1}
			role="img"
			aria-label="Test average precision by feature set and data set"
		>
			{#each apTicks as v (v)}
				<line x1={x1(v)} x2={x1(v)} y1={m1.t} y2={H1 - m1.b} class="grid" />
				<text x={x1(v)} y={H1 - 20} text-anchor="middle" class="num">{v.toFixed(1)}</text>
			{/each}
			<text x={(m1.l + W1 - m1.r) / 2} y={H1 - 2} text-anchor="middle" class="axis">
				test average precision
			</text>
			{#each SETS as s, i (s.k)}
				{@const y0 = m1.t + i * row1 + (stack1 ? 18 : 10)}
				<text
					x={stack1 ? 0 : m1.l - 12}
					y={stack1 ? y0 - 8 : y0 + 9}
					text-anchor={stack1 ? 'start' : 'end'}
					class="bar-label"
				>
					{s.t}
				</text>
				{#each DS as ds, j (ds.k)}
					{@const a = ds.d.ladder[s.k]}
					{@const b = ds.d.stress[s.k]}
					{@const y = y0 + j * 12}
					{@const t = mix.current}
					<line
						x1={x1(lerp(a.lo, b.lo, t))}
						x2={x1(lerp(a.hi, b.hi, t))}
						y1={y}
						y2={y}
						stroke={ds.c}
						stroke-width="1.6"
						stroke-linecap="round"
					/>
					{#if t > 0.02}
						<circle cx={x1(a.ap)} cy={y} r="2.4" fill="none" stroke={ds.c} opacity={0.6 * t} />
					{/if}
					<circle cx={x1(lerp(a.ap, b.ap, t))} cy={y} r="3.4" fill={ds.c} />
				{/each}
			{/each}
		</svg>
		<div class="key ui">
			{#each DS as ds (ds.k)}<span><i style:background={ds.c}></i>{ds.t}</span>{/each}
			{#if view === 'mule'}<span><i class="ring-dot"></i>as recorded</span>{/if}
		</div>
		<figcaption class="figure-caption">
			Test average precision of the bagged ensembles, with 95% intervals that resample laundering
			schemes. Switch to the stress test to route every laundering transfer of the test period
			through a fresh pass-through account: every model loses, exact cycle counts fall below the
			base on both benchmarks, and only topology on AMLworld keeps a gain over it, on laundering
			that does not go round.
		</figcaption>
	</figure>
	<p>
		Degrees carry most of the signal. Raw transfer features alone are close to useless on TransXion
		(a single model reaches an average precision of {num(tx.single.raw)}); adding the accounts’
		cumulative degrees, counterparties and volumes lifts it to {num(tx.single.deg)}, which already
		matches the best graph neural network that the benchmark’s authors report under the same split.
		Topology on its own, without degrees, reaches {num(tx.single.rawTopo)}: it is informative, but
		much of what it knows the degrees know too. On top of the base, the bagged ensembles gain
		{sgn(tx.gain['+CYC'].d)} from exact cycles and {sgn(tx.gain['+TOPO'].d)} from topology on TransXion,
		with intervals that include zero ({iv(tx.gain['+CYC'])} and {iv(tx.gain['+TOPO'])}), and
		{sgn(aml.gain['+CYC'].d)} and {sgn(aml.gain['+TOPO'].d)} on AMLworld, where both intervals exclude
		it. There the topology block also adds to exact cycles ({sgn(aml.cycToBoth.d)}; {iv(
			aml.cycToBoth
		)}).
	</p>

	<h2>Where the gain is</h2>
	<figure class="chart" bind:clientWidth={w2}>
		<svg
			viewBox="0 0 {W2} {H2}"
			width={W2}
			height={H2}
			role="img"
			aria-label="Gain in average precision over the base, by kind of laundering"
		>
			{#each gTicks as v (v)}
				<line x1={x2(v)} x2={x2(v)} y1={m2.t} y2={H2 - m2.b} class={v === 0 ? 'zero' : 'grid'} />
				<text x={x2(v)} y={H2 - 20} text-anchor="middle" class="num">{num(v, 1)}</text>
			{/each}
			<text x={(m2.l + W2 - m2.r) / 2} y={H2 - 2} text-anchor="middle" class="axis">
				gain in average precision over the base
			</text>
			{#each STRATA as st, i (st.t)}
				{@const y0 = m2.t + i * row2 + (stack2 ? 20 : 10)}
				<text
					x={stack2 ? 0 : m2.l - 12}
					y={stack2 ? y0 - 9 : y0 + 13}
					text-anchor={stack2 ? 'start' : 'end'}
					class="bar-label"
				>
					{st.t} <tspan class="n">({int(st.s.n)})</tspan>
				</text>
				{#each GAINS as g, j (g.k)}
					{@const e = st.s.gain[g.k]}
					{@const y = y0 + j * 11}
					<line
						x1={x2(e.lo)}
						x2={x2(e.hi)}
						y1={y}
						y2={y}
						stroke={st.ds.c}
						stroke-width="1.3"
						stroke-linecap="round"
					/>
					<path
						d={mark(g.shape, x2(e.d), y)}
						fill={st.fill ? st.ds.c : 'var(--bg-1)'}
						stroke={st.ds.c}
						stroke-width="1.3"
					/>
				{/each}
			{/each}
		</svg>
		<div class="key ui">
			{#each GAINS as g (g.k)}
				<span>
					<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
						<path d={mark(g.shape, 5, 5, 3.4)} fill="var(--ink-dim)" />
					</svg>
					added: {g.t}
				</span>
			{/each}
		</div>
		<figcaption class="figure-caption">
			Gain over the base for laundering transfers whose payer and payee lie on a directed cycle of
			the window graph (filled) and for the rest (open), each scored against all normal transfers;
			the number of laundering transfers in each group is in brackets. Topology helps where the
			money goes round, and on TransXion it costs a little everywhere else.
		</figcaption>
	</figure>
	<p>
		The average hides a split. In the test periods {pct(tx.sccShare.laundering)} of TransXion’s laundering
		transfers and {pct(aml.sccShare.laundering)} of AMLworld’s lie on a directed cycle of the window graph,
		against {pct(tx.sccShare.normal, 1)} and {pct(aml.sccShare.normal, 1)} of normal ones. On these, the
		base reaches an average precision of only {num(tx.strata.cyclic.base)} and {num(
			aml.strata.cyclic.base
		)}, and topology raises it by {sgn(tx.strata.cyclic.gain['+TOPO'].d)} and {sgn(
			aml.strata.cyclic.gain['+TOPO'].d
		)}. On TransXion the rest of the laundering pays for it ({sgn(
			tx.strata.acyclic.gain['+TOPO'].d
		)}): the normal transfers that do lie on a cycle now outrank acyclic laundering.
	</p>
	<p>
		Much of what looks like a topological win is the simplest cycle there is, a round trip. Of the
		{int(tx.ret.n)} cyclic laundering transfers in TransXion’s test period, {int(tx.ret.two)} close in
		two steps: the payee paid the payer back. One pairwise feature that records such round trips recovers
		most of the gain ({sgn(tx.pair.cycFlowPair.d)}; {iv(tx.pair.cycFlowPair)}), and what topology
		adds beyond it cannot be told from zero ({sgn(tx.pair.cycPairTopo.d)}; {iv(
			tx.pair.cycPairTopo
		)}). AMLworld’s rings are longer: of its {int(aml.ret.n)} cyclic laundering transfers, {int(
			aml.ret.two
		)} are round trips, {int(aml.ret.three_to_five)} close in three to five steps and {int(
			aml.ret.six_plus
		)} in six or more. There topology adds {sgn(aml.pair.allPairTopo.d)} ({iv(
			aml.pair.allPairTopo
		)}) over all laundering even to a base that knows about round trips, and recall on the
		generator’s own cycle typology rises from {num(aml.typology?.cycle.base ?? 0, 2)} to {num(
			aml.typology?.cycle.topo ?? 0,
			2
		)}. This is the clearest gain in our five studies.
	</p>

	<h2>A pass-through account is a cheap defence</h2>
	<p>
		Routing every laundering transfer of the test period through a fresh intermediary, so that each
		of its cycles doubles in length, lowers every model’s average precision, but not equally. Exact
		cycle counts turn from a gain into a loss on both benchmarks ({sgn(tx.stressGain['+CYC'].d)} on TransXion
		and {sgn(aml.stressGain['+CYC'].d)} on AMLworld, both intervals below zero). The topology block keeps
		a gain of {sgn(aml.stressGain['+TOPO'].d)} ({iv(aml.stressGain['+TOPO'])}) on AMLworld and loses {num(
			-tx.stressGain['+TOPO'].d
		)} on TransXion. Neither keeps its gain where the gain was: on laundering that lies on a directed
		cycle, topology changes the average precision by {sgn(tx.stressStrata.cyclic['+TOPO'].d)} on TransXion
		({iv(tx.stressStrata.cyclic['+TOPO'])}) and {sgn(aml.stressStrata.cyclic['+TOPO'].d)} on AMLworld
		({iv(aml.stressStrata.cyclic['+TOPO'])}). What it keeps on AMLworld it earns on laundering that
		does not go round ({sgn(aml.stressStrata.acyclic['+TOPO'].d)}). On a degree-preserving rewiring
		of the graph, which keeps every degree and flow feature and destroys every cycle, the cycle and
		topology blocks add nothing ({sgn(tx.nullGain['+CYC+TOPO'].d)}
		and {sgn(aml.nullGain['+CYC+TOPO'].d)}): the gain comes from real structure.
	</p>
	{#if tx.lenfree}
		<p>
			Length-free is not the same as robust to intermediaries. On TransXion the Hodge shares alone,
			which do not depend on how long a cycle is, lose {num(-tx.lenfree.stressHodge.d)} under the attack
			({iv(tx.lenfree.stressHodge)}), more than the full topology block. The intermediary changes
			the flow, not just the lengths. Most of TransXion’s cyclic laundering is round trips, which
			the Hodge decomposition sees as opposite flows that cancel; a pass-through account in each leg
			turns a round trip into a four-account loop whose money really goes round (median circulating
			share of cyclic laundering from {num(tx.lenfree.circ.cycClean ?? 0, 2)} to {num(
				tx.lenfree.circ.cycStressed ?? 0,
				2
			)}).{#if tx.lenfree.pairSame !== null}
				And {pct(tx.lenfree.pairSame)} of its laundering transfers share their pair of accounts with a
				normal transfer in the same direction and window, so the two legs close a triangle with it and
				part of their flow becomes circulation too.{/if} Models trained on clean laundering misread the
			new picture.{#if aml.lenfree}
				On AMLworld the Hodge shares change little under the attack ({sgn(
					aml.lenfree.stressHodge.d
				)};
				{iv(aml.lenfree.stressHodge)}), and the gain the block keeps comes from component size and
				return distance ({sgn(aml.lenfree.stressLen.d)}; {iv(aml.lenfree.stressLen)}), the two
				features that do depend on length. For a transfer that is not on a cycle both are constant,
				so what they add comes through the transfers that are on one, most of them normal. Our
				reading is that they help the trees tell normal transfers on large cycles from small rings:
				knowledge of the normal background, which the attack leaves alone.{/if}
		</p>
	{/if}

	<h2>The positive control</h2>
	<figure class="chart">
		<DetectChart
			rows={V.planted.rows}
			series={PLANTED}
			lo={2}
			hi={12}
			height={190}
			label="Share of planted ring transfers that each construction flags, by ring length"
		/>
		<figcaption class="figure-caption">
			The playground’s experiment on real data: {V.planted.nRings} directed rings of each length planted
			among ordinary accounts of one TransXion test block. Exact cycles, with or without time order, stop
			at length five; strongly connected components and the Hodge gradient share do not depend on length.
		</figcaption>
	</figure>
	<p>
		Strongly connected components see every planted ring, but they also put {pct(
			V.planted.normal.scc_same,
			1
		)} of the block’s ordinary transfers on some directed cycle. The Hodge gradient share has a median
		of {ringGrad.lo.toFixed(2)} to {ringGrad.hi.toFixed(2)} on the edges of rings of length 3 to 12, against
		{V.planted.normal.hodge_grad_share_median.toFixed(2)} on ordinary edges, and separates the two with
		an area under the ROC curve between {ringAuc.lo.toFixed(2)} and {ringAuc.hi.toFixed(2)} at every length.
		It is the one construction whose view of a ring does not depend on how long the ring is.
	</p>

	<h2>Reading</h2>
	<p>
		This is the first of our studies in which topology adds to the predictors a practitioner would
		use, and it does so where the generators put money on a directed cycle. Averaged over all
		laundering the gain is a few points, because most laundering in both benchmarks does not go
		round. Three conditions limit it. Both benchmarks are synthetic, and their laundering goes round
		exactly as often as their generators make it; on real payment data the share of cyclic
		laundering, and with it the value of these features, is unknown. The comparison is against
		strong and cheap baselines: degree counts alone match the published graph neural network. And
		the gain is visible only with care: with one hyper-parameter set, exact cycles changed
		AMLworld’s average precision by
		{sgn(aml.hp.a.d)}, with the other by {sgn(aml.hp.b.d)}, both intervals excluding zero. See the
		<a href={resolve('/paper')}>paper</a> for the full design, the tables and the intervals.
	</p>
</section>

<style>
	.g {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.7rem;
		align-content: start;
		min-width: 0;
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
	.g-key .nd.member {
		background: var(--rose);
	}
	.g-key .nd.mule {
		border: 1.4px solid var(--rose);
		width: 7px;
		height: 7px;
	}
	.g-key .ln {
		width: 16px;
		height: 2px;
		border-radius: 1px;
	}
	.g-key .ln.seen {
		background: var(--rose);
	}
	.g-key .ln.missed {
		background: linear-gradient(90deg, var(--rose) 55%, transparent 55%) 0 0 / 6px 2px repeat-x;
		opacity: 0.7;
	}
	.insp {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.9rem;
		align-items: baseline;
		min-height: 2.9em;
		margin: 0;
		padding: 0.55rem 0.8rem;
		border-radius: var(--radius-sm);
		background: var(--well);
		border: 1px solid var(--line-faint);
		font-size: 0.74rem;
		line-height: 1.5;
		color: var(--ink-dim);
	}
	.insp b {
		font-weight: 500;
		color: var(--ink-bright);
		font-variant-numeric: tabular-nums;
	}
	.insp b.rose {
		color: var(--rose);
	}
	/* the sweep sits under the graph; on a phone, under the controls */
	.lab {
		grid-template-rows: auto 1fr;
	}
	.lab > .side {
		grid-column: 2;
		grid-row: 1 / span 2;
	}
	.sweep {
		grid-column: 1;
		align-self: start;
		min-width: 0;
		padding-top: 0.9rem;
		border-top: 1px solid var(--line-faint);
	}
	@media (max-width: 900px) {
		.lab {
			grid-template-rows: none;
		}
		.lab > .side {
			grid-column: 1;
			grid-row: auto;
		}
	}
	.pane-title {
		margin: 0 0 0.5rem;
		font-size: 0.74rem;
		color: var(--ink-dim);
	}
	.det {
		justify-self: stretch;
		display: grid;
		gap: 0.1rem;
	}
	.det-head,
	.det-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 3rem 3.6rem;
		gap: 0.4rem;
		align-items: baseline;
	}
	.det-head {
		font-size: 0.66rem;
		color: var(--ink-faint);
		letter-spacing: 0.04em;
		padding: 0 0.5rem;
	}
	.det-head span:not(:first-child) {
		text-align: right;
	}
	.det-row {
		border: 0;
		background: none;
		font: inherit;
		text-align: left;
		color: var(--ink-dim);
		padding: 0.36rem 0.5rem;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition:
			background 0.15s var(--ease),
			color 0.15s var(--ease);
	}
	.det-row:hover {
		background: var(--hover);
		color: var(--ink-bright);
	}
	.det-row.on {
		background: var(--seg-on);
		box-shadow: inset 0 0 0 1px var(--seg-on-ring);
		color: var(--ink-bright);
	}
	.det-row:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: -2px;
	}
	.det-row b {
		text-align: right;
		font-weight: 500;
		color: var(--ink-bright);
		font-variant-numeric: tabular-nums;
	}
	.det-row b.o {
		color: var(--ink-dim);
		font-weight: 400;
	}
	.det-name {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		white-space: nowrap;
	}
	.det-name i {
		width: 12px;
		height: 3px;
		border-radius: 2px;
		flex: none;
	}
	.det-def {
		margin: 0.2rem 0 0;
	}
	.note {
		margin: 0;
	}
	.chart {
		margin: 1.4rem 0 1.8rem;
	}
	.chart svg {
		display: block;
		overflow: visible;
		max-width: 100%;
		height: auto;
	}
	.fig-tools {
		display: flex;
		justify-content: center;
		margin-bottom: 0.8rem;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem 1.1rem;
		margin-top: 0.4rem;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.key i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
	.key i.ring-dot {
		background: none;
		border: 1px solid var(--ink-dim);
		width: 6px;
		height: 6px;
	}
	svg .grid {
		stroke: var(--line-faint);
	}
	svg .zero {
		stroke: var(--ink-ghost);
	}
	svg .bar-label {
		font-family: var(--font-ui);
		font-size: 10.5px;
		fill: var(--ink-dim);
	}
	svg .bar-label .n {
		fill: var(--ink-faint);
	}
	svg .num {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	svg .axis {
		font-family: var(--font-ui);
		font-size: 10px;
		fill: var(--ink-faint);
	}
</style>
