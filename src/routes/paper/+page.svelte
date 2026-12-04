<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import DocHeader from '#lib/components/DocHeader.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import {
		PaperIcon,
		PdfIcon,
		TestIcon,
		SourceCodeIcon,
		GithubIcon,
		CopyIcon,
		CheckIcon,
		TutorialIcon,
		ArrowRightIcon,
		PlayIcon
	} from '#lib/icons.js';
	import { video } from '#lib/video.js';

	const bib = `@misc{aboutorabi2026topology,
  title  = {What Does Topology Add? A Critical Review of Topological Data
            Analysis in Finance and Accounting, with Five Null-Calibrated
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
			d: 'The question every topological feature has to answer, and nine contributions.'
		},
		{
			n: '2',
			t: 'Topological preliminaries',
			d: 'Rips persistence, landscapes, Ball Mapper. Three propositions: landscape norms are power sums of bar lengths, and for Gaussian and elliptical data they factor into volatility times a function of the correlation structure and the tails.',
			href: '/tutorial' as const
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
			d: 'Gidea and Katz replicated on 1992–2026 and extended to ten markets, with Gaussian, exact-covariance and elliptical twins, placebo-calibrated trend tests before 46 drawdowns and strictly out-of-sample forecasts.',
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
			d: 'The Ball Mapper picture of failure turned into tests on 6,819 Taiwanese firms: real structure, all of it explained by a linear score, with a statistic that has power against that null; and the predictive value of local topology.',
			href: '/bankruptcy' as const
		},
		{
			n: '7',
			t: 'Study 4: a payment network',
			d: 'Cycles and flag-complex persistence of Bitcoin transaction neighbourhoods in the Elliptic data, against transaction features, neighbour averages and graph neural networks, with a temporal split.',
			href: '/network' as const
		},
		{
			n: '8',
			t: 'Study 5: laundering rings',
			d: 'Hodge flow, strongly connected components and exact cycle counts on TransXion and AMLworld, with bagged ensembles, intervals over laundering schemes, a rewired null, planted rings and pass-through accounts.',
			href: '/laundering' as const
		},
		{
			n: '9',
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
		content="What Does Topology Add? A critical review of topological data analysis in finance and accounting, with five null-calibrated case studies."
	/>
</svelte:head>

<DocHeader
	icon={PaperIcon}
	eyebrow="Working paper · December 2026"
	title="What Does Topology Add?"
	subtitle="A critical review of topological data analysis in finance and accounting, with five null-calibrated case studies"
/>

<section class="plate paper-top">
	<div class="abstract panel">
		<p class="eyebrow"><Icon icon={PaperIcon} size={15} />Abstract</p>
		<p>
			Topological data analysis (TDA) promises to reveal the shape of financial data: loops in
			clouds of returns before a crash, pockets of ratio space where fraud and failure gather, and
			cycles in payment networks. We review its uses in markets, corporate finance, credit,
			accounting and blockchains, and we test the field’s central claims against null models that
			match them. Three elementary results frame the tests: the norm of a persistence landscape is a
			power sum of bar lengths, and for elliptical data, Gaussian data included, its expectation is
			the trace of the covariance matrix times a function of the normalised spectrum and the radial
			law.
		</p>
		<p>
			In ten markets, from index blocks to single stocks, cryptocurrencies and delay embeddings, we
			compare the landscape-norm crash signal of Gidea and Katz with <em>elliptical twins</em>,
			clouds that share each window’s covariance and radial law and nothing else. Once the twin
			test’s own bias in high dimension is calibrated, the norm stays within the range of its twins
			in six markets, and in the other four, two of them delay embeddings for which such twins are
			not exact, it falls short of them, with fewer loops, never significantly more; Gaussian twins
			mistake heavy tails for missing topology in 8–43% of windows. The pre-crash trends of Gidea
			and Katz replicate under their protocol, but trends as strong are common at ordinary dates,
			and the covariance alone produces them. Before 46 drawdowns the trend test fires about as
			often as chance, and out of sample the norm adds nothing to VIX, nor to volatility models that
			include the window’s own variance.
		</p>
		<p>
			On the AAER misstatement benchmark and on Taiwanese bankruptcies, Ball Mapper shows
			misstatement and failure concentrated far beyond what label permutations produce, but
			shuffling labels within bins of a linear score reproduces all of it, with a test that at the
			size of the Taiwanese data would usually find a strong pocket of risk, though rarely a
			moderate one; on the rarer AAER misstatements its power is likely lower and unmeasured. On the
			Elliptic Bitcoin graph, the topology of a transaction’s neighbourhood predicts illicit
			activity on its own, mostly through the feature distances along its edges rather than its
			homology, but it adds nothing to the transaction’s own features, and static graph
			convolutional networks do no better than trees.
		</p>
		<p>
			On two synthetic payment benchmarks with labelled laundering, TransXion and AMLworld, exact
			cycles and topology with no cap on cycle length (Hodge circulation and strongly connected
			components) add a few points of average precision over all laundering, a tenth to a fifth on
			laundering that moves in a directed cycle, and nothing on a degree-preserving rewired graph. A
			pass-through account inserted into every laundering transfer removes the gain on laundering
			that goes round on both benchmarks, also for the features that do not depend on cycle length,
			because it changes which flows cancel and which circulate. Topology thus adds to the
			predictors a practitioner would already use only where money goes round, and even there by a
			margin that single model fits cannot resolve; elsewhere it gives faithful pictures of second
			moments, tails and linear scores. We release an in-browser persistence engine, an interactive
			companion site, a methods note on testing outcome maps, and seven validation standards.
		</p>
	</div>
	<aside class="side">
		<a class="btn btn-primary" href={asset('paper/phifa-paper.pdf')}>
			<Icon icon={PdfIcon} size={15} />Download the PDF
		</a>
		<a class="btn" href={asset('paper/phifa-methods-note.pdf')}>
			<Icon icon={TestIcon} size={15} />Methods note: Is it the shape or the score? (PDF)
		</a>
		<a class="btn" href="https://github.com/eliaboutorabi/phifa/tree/main/paper">
			<Icon icon={SourceCodeIcon} size={15} />LaTeX source
		</a>
		<a class="btn" href="https://github.com/eliaboutorabi/phifa">
			<Icon icon={GithubIcon} size={15} />Code and data pipeline
		</a>
		<a class="btn" href={resolve('/tutorial')}>
			<Icon icon={TutorialIcon} size={15} />Background: the tutorial
		</a>
		<a class="btn" href="{resolve('/')}#video">
			<Icon icon={PlayIcon} size={15} />Watch the {video.minutes}-minute video
		</a>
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
						{#if s.href}<a href={resolve(s.href)}>
								{s.t}<Icon icon={ArrowRightIcon} size={13} class="toc-arrow" />
							</a>{:else}{s.t}{/if}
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
			<Icon icon={copied ? CheckIcon : CopyIcon} size={15} />{copied ? 'Copied' : 'Copy BibTeX'}
		</button>
	</div>
</section>

<style>
	.toc :global(.toc-arrow) {
		margin-left: 0.35rem;
		vertical-align: -0.1em;
		opacity: 0.6;
	}
	.paper-top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 260px;
		gap: 1.5rem;
		align-items: start;
	}
	.abstract {
		padding: 1.4rem 1.6rem;
	}
	.abstract p:not(.eyebrow) {
		font-size: 0.98rem;
		margin: 0 0 0.8rem;
	}
	.abstract p:last-child {
		margin: 0;
	}
	.side {
		display: grid;
		gap: 0.6rem;
	}
	/* the long labels wrap inside the 260 px column instead of running past it */
	.side .btn {
		text-align: center;
		white-space: normal;
		text-wrap: balance;
		padding-block: 0.4rem;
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
