<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import { twoLoops } from '#lib/clouds.js';
	import Icon from '#lib/components/Icon.svelte';
	import { chapters } from '#lib/tutorial/chapters.js';
	import {
		PaperIcon,
		TutorialIcon,
		ReviewIcon,
		ArrowRightIcon,
		MarketsIcon,
		FraudIcon,
		FailureIcon,
		NetworkIcon,
		LaunderingIcon,
		CpuIcon,
		SourceCodeIcon,
		CheckListIcon,
		PlaygroundIcon
	} from '#lib/icons.js';
	import V from '../../results/engine_validation.json';
	import FR from '../../results/fraud.json';
	import BK from '../../results/bankruptcy.json';
	import MP from '../../results/markets_panel.json';
	import EL from '../../results/elliptic.json';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const cloud = twoLoops(5);
	let eps = $state(0.32);
	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		let raf = 0;
		const t0 = performance.now();
		const tick = (t: number) => {
			const s = ((t - t0) / 9000) % 1;
			eps = 0.05 + 0.95 * (0.5 - 0.5 * Math.cos(2 * Math.PI * s));
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const fbm = (
		FR.ball_mapper as unknown as Record<string, { morans_I: number; morans_I_null_q95: number }>
	)['0.55'];
	const fd = (
		FR.paired_bootstrap_delta_auc as unknown as Record<
			string,
			{ mean: number; lo: number; hi: number }
		>
	)['rusboost: raw28+geo+tda vs raw28+geo'];
	const bkd = (BK.cv as unknown as Record<string, { d_auc_mean: number }>)[
		'All-95 + geo + TDA GBM minus All-95 + geo GBM'
	];
	const elDelta = (
		EL.paired_block_bootstrap as unknown as Record<string, Record<string, { mean: number }>>
	)['hgb: AF+graph+agg+topo vs AF+graph+agg'].ap;
	const pct = (v: number, d = 0) => (100 * v).toFixed(d) + '%';
	const sgn = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(3)}`;
	const S5 = $derived(data.aml);

	const studies = $derived([
		{
			href: '/markets' as const,
			icon: MarketsIcon,
			tag: 'Study 1 · Equity markets',
			title: 'Is there a topological crash signal?',
			stat: pct(MP.universes.us.calibration.norm_ellip.above, 1),
			statLabel: 'of US index windows beat their elliptical twin at the 5% level (4.95% by chance)',
			text: 'Persistence landscapes of returns in ten markets, from US indices to cryptocurrencies, against twins with the same covariance and tails. The norm is a volatility, correlation and tail index in disguise.'
		},
		{
			href: '/fraud' as const,
			icon: FraudIcon,
			tag: 'Study 2 · Accounting fraud',
			title: 'Where do misstatements live?',
			stat: fbm.morans_I.toFixed(2),
			statLabel: `Moran’s I of the AAER rate on the Ball Mapper graph (null 95th percentile ${fbm.morans_I_null_q95.toFixed(2)})`,
			text: `146,045 firm-years from the public AAER benchmark, mapped by Ball Mapper and tested out of time. The map’s structure is that of a linear score; local topology changes AUC by ${fd.mean >= 0 ? '+' : '−'}${Math.abs(fd.mean).toFixed(3)} over raw items and geometry.`
		},
		{
			href: '/bankruptcy' as const,
			icon: FailureIcon,
			tag: 'Study 3 · Corporate failure',
			title: 'The shape of corporate failure',
			stat: BK.neighbours['10'].lift.toFixed(1) + '×',
			statLabel: 'concentration of failed firms among the neighbours of failed firms',
			text: `6,819 Taiwanese firms in an Altman-style ratio space, with a Ball Mapper you can rebuild and recolour in your browser. Failure is local, and a straight line explains where; local topology adds ${bkd.d_auc_mean >= 0 ? '+' : '−'}${Math.abs(bkd.d_auc_mean).toFixed(3)} AUC.`
		},
		{
			href: '/network' as const,
			icon: NetworkIcon,
			tag: 'Study 4 · Payment networks',
			title: 'The topology of a payment network',
			stat: `${elDelta.mean >= 0 ? '+' : '−'}${Math.abs(elDelta.mean).toFixed(3)}`,
			statLabel: 'change in average precision from adding ego-network topology to the best model',
			text: `${EL.n_labelled.toLocaleString()} labelled Bitcoin transactions, with each neighbourhood’s cycles and persistent homology computed live. On its own, neighbourhood topology predicts illicit payments mostly through the distances it is built from, and the transaction’s own features already know it.`
		},
		{
			href: '/laundering' as const,
			icon: LaunderingIcon,
			tag: 'Study 5 · Laundering rings',
			title: 'Money that comes back',
			wide: true,
			stat: sgn(S5.cyclicAml.d),
			statLabel: `average precision topology adds on laundering that goes round, AMLworld (${sgn(S5.cyclicTx.d)} on TransXion)`,
			text: `${(S5.transfers / 1e6).toFixed(1)} million labelled account-to-account transfers on two anti-money-laundering benchmarks. Plant a ring in a payment graph and watch exact cycle counts lose it at length six while Hodge flow and strongly connected components see it at any length. The one place where topology adds to strong baselines, on synthetic data: a tenth to a fifth of average precision on laundering that goes round, a few points overall (${sgn(S5.allAml.d)} on AMLworld, ${sgn(S5.allTx.d)} on TransXion).`
		}
	]);
</script>

<svelte:head>
	<title>phifa · What does topology add to finance and accounting?</title>
	<meta
		name="description"
		content="A critical review of topological data analysis in finance and accounting, with five null-calibrated case studies and interactive demos computed in the browser."
	/>
</svelte:head>

<section class="wide hero">
	<div class="hero-text">
		<p class="eyebrow">
			<span>Persistent homology ·</span> <span>finance ·</span> <span>accounting</span>
		</p>
		<h1>What does topology <span class="iridescent">add</span>?</h1>
		<p class="lede">
			Topological data analysis promises to see the shape of markets and balance sheets: loops in
			return clouds before a crash, pockets of ratio space where fraud and failure gather. This
			project reviews the field and puts its main claims to the test against honest null models, on
			public data, with every computation reproducible and every diagram on these pages computed in
			your browser.
		</p>
		<div class="cta">
			<a class="btn btn-primary" href={resolve('/paper')}>
				<Icon icon={PaperIcon} size={15} />Read the paper
			</a>
			<a class="btn" href={resolve('/tutorial')}>
				<Icon icon={TutorialIcon} size={15} />Learn the prerequisites
			</a>
			<a class="btn" href={resolve('/review')}>
				<Icon icon={ReviewIcon} size={15} />The literature review
			</a>
		</div>
	</div>
	<div class="hero-art" aria-hidden="true">
		<PointCloud
			points={cloud}
			{eps}
			width={460}
			height={380}
			label="Two noisy loops with a growing Vietoris–Rips complex"
		/>
		<p class="ui faint art-cap">ε = {eps.toFixed(2)}: two loops are born, then filled in</p>
	</div>
</section>

<section class="wide studies">
	{#each studies as s (s.href)}
		<a class="study panel" class:wide-card={'wide' in s} href={resolve(s.href)}>
			<p class="eyebrow"><span class="study-ico"><Icon icon={s.icon} size={16} /></span>{s.tag}</p>
			<h2>{s.title}</h2>
			<div class="stat-row">
				<span class="stat">{s.stat}</span>
				<span class="stat-label">{s.statLabel}</span>
			</div>
			<p>{s.text}</p>
			<span class="more ui">Explore the study<Icon icon={ArrowRightIcon} size={14} /></span>
		</a>
	{/each}
</section>

<section class="wide learn">
	<div class="learn-card panel">
		<div class="learn-text">
			<p class="eyebrow"><Icon icon={TutorialIcon} size={15} />Tutorial</p>
			<h2>New to topology? Start here.</h2>
			<p>
				Ten short chapters teach everything the paper assumes, from point clouds and Vietoris–Rips
				complexes to persistence, landscapes, null models, Ball Mapper, map tests, honest evaluation
				and graph cycles. Every chapter has live figures and questions to check yourself.
			</p>
			<div class="cta">
				<a class="btn btn-primary" href={resolve('/tutorial')}>
					Open the tutorial<Icon icon={ArrowRightIcon} size={15} />
				</a>
				<a class="btn" href={resolve('/primer')}>
					<Icon icon={PlaygroundIcon} size={15} />Persistence playground
				</a>
			</div>
		</div>
		<ol class="learn-list ui">
			{#each chapters as c, k (c.slug)}
				<li>
					<a href={`${resolve('/tutorial')}/${c.slug}/`}>
						<span class="ln">{k + 1}</span><Icon icon={c.icon} size={15} /><span>{c.title}</span>
					</a>
				</li>
			{/each}
		</ol>
	</div>
</section>

<section class="plate summary">
	<div>
		<h2>The short version</h2>
		<p>
			Topology draws faithful pictures. Ball Mapper shows where in ratio space misstatement and
			failure concentrate, and the concentration survives permutation tests. But in our data the
			pictures show what a linear score on the same ratios already knows: shuffle the labels among
			firms with the same score and every pattern remains. As a <em>predictor</em> the record is no better:
			the celebrated landscape norm of return windows is explained by volatility, correlation and heavy
			tails in ten markets, and local persistent homology adds nothing to raw accounting data, simple
			geometry or a transaction’s own features.
		</p>
		<p>
			Relational data were the best hope, so we tested payment networks too. The topology of a
			Bitcoin transaction’s neighbourhood does carry signal, and illicit payments sit near fewer
			cycles than licit ones, but nothing that the transaction’s features do not already know.
			Between bank accounts, where money can come back to where it started, topology finally adds
			something: on two synthetic laundering benchmarks it lifts average precision by a tenth to a
			fifth on laundering that goes round, and by a few points overall, though not against a
			launderer who routes every transfer through an intermediary. Whether real ledgers and payment
			data behave the same way is the question that stays open.
		</p>
	</div>
	<div class="principles panel">
		<p class="eyebrow"><Icon icon={CheckListIcon} size={15} />Seven validation standards</p>
		<ol class="ui">
			<li>
				Compare with a null that matches the claim (an elliptical twin for “shape beyond
				covariance”, a linear-score null for “structure a linear model misses”), and check its
				power.
			</li>
			<li>Report volatility, correlation and VIX alongside any norm.</li>
			<li>Use strictly past data, with a gap equal to the horizon.</li>
			<li>Calibrate trend statistics against a placebo.</li>
			<li>Beat simple persistence statistics and plain geometry.</li>
			<li>Fix parameters in advance or tune them in nested folds.</li>
			<li>Respect benchmark protocols, including serial-fraud rules.</li>
		</ol>
	</div>
</section>

<section class="plate engine panel">
	<div>
		<p class="eyebrow"><Icon icon={CpuIcon} size={15} />Under the hood</p>
		<h2>A persistence engine in your browser</h2>
		<p>
			Every diagram, barcode and Ball Mapper graph on this site is computed live by a small
			TypeScript engine: Vietoris–Rips persistence in degrees 0 and 1 by coboundary reduction with
			clearing (the approach of Ripser), persistence landscapes in closed form, and Ball Mapper. It
			agrees with ripser.py on all {V.pairs_compared.toLocaleString('en-US')} persistence pairs of {V.n_clouds}
			test clouds, and handles a 50-point window of market returns in a few milliseconds.
		</p>
		<p class="ui faint code-link">
			<Icon icon={SourceCodeIcon} size={15} />Code, data pipeline and paper:
			<a href="https://github.com/eliaboutorabi/phifa">github.com/eliaboutorabi/phifa</a>
		</p>
	</div>
</section>

<style>
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
		gap: 3rem;
		align-items: center;
		padding-top: 4.5rem;
		padding-bottom: 3rem;
	}
	h1 {
		font-size: clamp(2.4rem, 5.2vw, 4.2rem);
		line-height: 1.05;
		margin: 0.6rem 0 1.2rem;
	}
	.cta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1.6rem;
	}
	.hero-art {
		display: grid;
		justify-items: center;
		gap: 0.4rem;
	}
	.art-cap {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	.studies {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 1.2rem;
		margin: 1rem auto 3rem;
	}
	.study {
		display: grid;
		align-content: start;
		gap: 0.5rem;
		padding: 1.4rem 1.5rem;
		background-image: var(--panel);
		color: var(--ink);
		transition:
			transform 0.25s var(--ease),
			box-shadow 0.25s var(--ease);
	}
	.study:hover {
		transform: translateY(-3px);
		box-shadow:
			0 0 0 1px var(--line-strong),
			var(--shadow);
		color: var(--ink);
	}
	.study h2 {
		font-size: 1.6rem;
		margin: 0.1rem 0 0.4rem;
	}
	.study p:not(.eyebrow) {
		font-size: 0.95rem;
		margin: 0;
	}
	.study .eyebrow {
		margin: 0 0 0.2rem;
	}
	.hero .eyebrow {
		flex-wrap: wrap;
		column-gap: 0.4em;
	}
	.hero .eyebrow span {
		white-space: nowrap;
	}
	.stat-row {
		display: grid;
		gap: 0.3rem;
		margin: 0.3rem 0 0.6rem;
	}
	.stat-row .stat-label {
		text-transform: none;
		letter-spacing: 0.01em;
		font-size: 0.75rem;
		line-height: 1.4;
	}
	.study .eyebrow {
		gap: 0.6rem;
	}
	.study-ico {
		display: inline-grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 0.55rem;
		background: var(--gold-soft);
		color: var(--gold);
	}
	.more {
		margin-top: 0.6rem;
		font-size: 0.8rem;
		color: var(--gold-bright);
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		transition: gap 0.2s var(--ease);
	}
	.study:hover .more {
		gap: 0.55rem;
	}
	.learn {
		margin: 0 auto 3.5rem;
	}
	.learn-card {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
		gap: 2.5rem;
		padding: 1.8rem 2rem;
		align-items: center;
	}
	.learn-text h2 {
		margin: 0.4rem 0 0.6rem;
	}
	.learn-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.15rem 1rem;
	}
	.learn-list a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.5rem;
		border-radius: 0.5rem;
		background: none;
		color: var(--ink-dim);
		font-size: 0.82rem;
	}
	.learn-list a:hover {
		background: var(--gold-soft);
		color: var(--ink-bright);
	}
	.learn-list .ln {
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
		min-width: 1.1rem;
		text-align: right;
	}
	.learn-list :global(.ico) {
		color: var(--gold);
		flex: none;
	}
	.code-link {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.summary {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr);
		gap: 2.5rem;
		align-items: start;
		margin-bottom: 3rem;
	}
	.summary h2 {
		margin-top: 0;
	}
	.principles {
		padding: 1.2rem 1.4rem;
	}
	.principles ol {
		margin: 0;
		padding-left: 1.2rem;
		list-style: decimal;
		font-size: 0.82rem;
		color: var(--ink-dim);
		display: grid;
		gap: 0.4rem;
	}
	.engine {
		padding: 1.6rem 1.8rem;
	}
	.principles li::marker {
		color: var(--gold);
		font-weight: 600;
	}
	.engine h2 {
		margin-top: 0.2rem;
	}
	/* the fifth study spans the row: text on the left, its number on the right */
	.study.wide-card {
		grid-column: 1 / -1;
		grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
		column-gap: 2.5rem;
	}
	.study.wide-card > :global(*) {
		grid-column: 1;
	}
	.study.wide-card .stat-row {
		grid-column: 2;
		grid-row: 1 / span 4;
		align-self: center;
		margin: 0;
		padding-left: 2rem;
		border-left: 1px solid var(--line-faint);
	}
	@media (max-width: 900px) {
		.study.wide-card {
			grid-template-columns: minmax(0, 1fr);
		}
		.study.wide-card .stat-row {
			grid-column: 1;
			grid-row: auto;
			margin: 0.3rem 0 0.6rem;
			padding-left: 0;
			border-left: 0;
		}
	}
	@media (max-width: 900px) {
		.hero,
		.summary,
		.studies,
		.learn-card {
			grid-template-columns: minmax(0, 1fr);
		}
		.hero {
			padding-top: 2.5rem;
			gap: 1.5rem;
		}
		.hero-art {
			max-width: 24rem;
			width: 100%;
			justify-self: center;
		}
	}
	@media (max-width: 640px) {
		.learn-card {
			padding: 1.3rem 1.2rem;
			gap: 1.5rem;
		}
		.learn-list {
			grid-template-columns: minmax(0, 1fr);
		}
		.study {
			padding: 1.2rem 1.2rem 1.25rem;
		}
		.study h2 {
			font-size: 1.4rem;
		}
		.engine {
			padding: 1.25rem 1.2rem;
		}
	}
</style>
