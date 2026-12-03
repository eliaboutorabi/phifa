<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import DocHeader from '#lib/components/DocHeader.svelte';

	const bib = `@misc{aboutorabi2026topology,
  title  = {What Does Topology Add? A Critical Review of Topological Data
            Analysis in Finance and Accounting, with Three Null-Calibrated
            Case Studies},
  author = {Aboutorabi, Elham},
  year   = {2026},
  note   = {Working paper},
  url    = {https://github.com/eliaboutorabi/phifa}
}`;

	const sections = [
		{
			n: '1',
			t: 'Introduction',
			d: 'The question every topological feature has to answer, and six contributions.'
		},
		{
			n: '2',
			t: 'Topological preliminaries',
			d: 'Rips persistence, landscapes, Ball Mapper. Two propositions: landscape norms are power sums of bar lengths, and for Gaussian data they factor into volatility times a function of the correlation structure.',
			href: '/primer' as const
		},
		{
			n: '3',
			t: 'The literature',
			d: 'Crash warning, the volatility critique, turbulence and portfolios, crypto-assets, firms and credit, accounting fraud and ledgers, blockchains, deployment and public datasets. Every reference checked against its Crossref or arXiv record.',
			href: '/review' as const
		},
		{
			n: '4',
			t: 'Study 1: markets',
			d: 'Gidea and Katz replicated on 1992–2026 with covariance-matched Gaussian twins, placebo-calibrated trend tests and strictly out-of-sample forecasts.',
			href: '/markets' as const
		},
		{
			n: '5',
			t: 'Study 2: accounting fraud',
			d: 'The first topological study of the AAER benchmark: a Ball Mapper atlas tested against label permutations and a linear-score null, and local persistent homology as an out-of-time predictor.',
			href: '/fraud' as const
		},
		{
			n: '6',
			t: 'Study 3: corporate failure',
			d: 'The Ball Mapper picture of failure turned into tests on 6,819 Taiwanese firms: real structure, all of it explained by a linear score; and the predictive value of local topology.',
			href: '/bankruptcy' as const
		},
		{
			n: '7',
			t: 'Discussion',
			d: 'What topology adds, seven validation standards, a ranked research agenda, limitations.'
		}
	];
	let copied = $state(false);
</script>

<svelte:head>
	<title>Paper · phifa</title>
	<meta
		name="description"
		content="What Does Topology Add? A critical review of topological data analysis in finance and accounting, with three null-calibrated case studies."
	/>
</svelte:head>

<DocHeader
	eyebrow="Working paper · December 2026"
	title="What Does Topology Add?"
	subtitle="A critical review of topological data analysis in finance and accounting, with three null-calibrated case studies"
/>

<section class="plate paper-top">
	<div class="abstract panel">
		<p class="eyebrow">Abstract</p>
		<p>
			Topological data analysis (TDA) promises to see the shape of financial data: loops in clouds
			of returns before a crash, pockets of ratio space where fraud and failure gather. We review
			the use of persistent homology and Mapper-type methods in markets, corporate finance, credit,
			accounting, surveillance and blockchains, and we test the field's central claims against null
			models that match them. Two elementary results frame the tests: the norm of a persistence
			landscape is a power sum of bar lengths, and for Gaussian data it factors into the trace of
			the covariance matrix times a function of the normalised covariance spectrum. On 35 years of
			daily returns of four US equity indices, the landscape-norm crash signal of Gidea and Katz
			stays within the range of covariance-matched Gaussian clouds, its pre-Lehman trend is the
			trend of volatility, and it adds nothing to realised volatility, VIX and correlation in
			strictly out-of-sample forecasts. On the public AAER misstatement benchmark and on 6,819
			records of Taiwanese companies, Ball Mapper shows strong spatial concentration of misstatement
			and failure and very different failure rates inside a linear danger zone. A null that shuffles
			labels only among firms with the same linear score reproduces all of it, and local persistent
			homology does not improve out-of-time or cross-validated prediction over raw accounting data
			and simple local geometry. In these settings topological summaries are faithful pictures of
			second moments and linear gradients rather than new information; the case for topology is
			strongest where the data are genuinely relational. We release an in-browser persistence
			engine, an interactive companion site and seven validation standards.
		</p>
	</div>
	<aside class="side">
		<a class="btn btn-primary" href={asset('paper/phifa-paper.pdf')}>Download the PDF</a>
		<a class="btn" href="https://github.com/eliaboutorabi/phifa/tree/main/paper">LaTeX source</a>
		<a class="btn" href="https://github.com/eliaboutorabi/phifa">Code and data pipeline</a>
		<div class="meta ui">
			<div><span>Author</span><b>Elham Aboutorabi</b></div>
			<div><span>Status</span><b>Working paper, not yet submitted</b></div>
			<div>
				<span>Reproducibility</span><b>every number generated by scripts in the repository</b>
			</div>
		</div>
	</aside>
</section>

<section class="plate">
	<h2>Contents</h2>
	<ol class="toc">
		{#each sections as s (s.n)}
			<li>
				<span class="num">{s.n}</span>
				<div>
					<p class="t">
						{#if s.href}<a href={resolve(s.href)}>{s.t}</a>{:else}{s.t}{/if}
					</p>
					<p class="d">{s.d}</p>
				</div>
			</li>
		{/each}
	</ol>
</section>

<section class="plate">
	<h2>Cite</h2>
	<div class="bib panel">
		<pre>{bib}</pre>
		<button
			class="btn"
			onclick={async () => {
				await navigator.clipboard.writeText(bib);
				copied = true;
				setTimeout(() => (copied = false), 1500);
			}}
		>
			{copied ? 'Copied' : 'Copy BibTeX'}
		</button>
	</div>
</section>

<style>
	.paper-top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 260px;
		gap: 1.5rem;
		align-items: start;
	}
	.abstract {
		padding: 1.4rem 1.6rem;
	}
	.abstract p:last-child {
		margin: 0;
		font-size: 0.98rem;
	}
	.side {
		display: grid;
		gap: 0.6rem;
	}
	.side .btn {
		text-align: center;
	}
	.meta {
		margin-top: 0.8rem;
		display: grid;
		gap: 0.5rem;
		font-size: 0.78rem;
	}
	.meta div {
		display: grid;
	}
	.meta span {
		color: var(--ink-faint);
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
	}
	.meta b {
		font-weight: 500;
		color: var(--ink);
	}
	.toc {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 0.9rem;
	}
	.toc li {
		display: grid;
		grid-template-columns: 2.2rem 1fr;
		gap: 0.6rem;
	}
	.toc .num {
		font-family: var(--font-display);
		color: var(--gold);
		font-size: 1.2rem;
	}
	.toc .t {
		margin: 0;
		font-family: var(--font-elegant);
		font-size: 1.3rem;
		color: var(--ink-bright);
	}
	.toc .d {
		margin: 0.1rem 0 0;
		color: var(--ink-dim);
		font-size: 0.95rem;
	}
	.bib {
		padding: 1rem 1.2rem;
		display: grid;
		gap: 0.6rem;
		justify-items: start;
	}
	pre {
		margin: 0;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		color: var(--ink-dim);
		white-space: pre-wrap;
	}
	@media (max-width: 800px) {
		.paper-top {
			grid-template-columns: 1fr;
		}
	}
</style>
