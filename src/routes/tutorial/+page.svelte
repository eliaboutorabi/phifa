<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { chapters } from '#lib/tutorial/chapters.js';
	import {
		TutorialIcon,
		ArrowRightIcon,
		ClockIcon,
		MarketsIcon,
		FraudIcon,
		FailureIcon,
		NetworkIcon,
		LaunderingIcon,
		TestIcon,
		DoneIcon,
		CpuIcon,
		CheckListIcon,
		PlaygroundIcon,
		PaperIcon
	} from '#lib/icons.js';

	const parts = [
		{
			name: 'Foundations',
			d: 'From data to shapes: point clouds, complexes and the homology that counts their holes.'
		},
		{
			name: 'Persistence',
			d: 'Following holes across all scales at once, and turning the result into numbers.'
		},
		{
			name: 'Inference',
			d: 'Deciding whether a shape is real: null models, maps, tests and honest evaluation.'
		},
		{ name: 'Graphs', d: 'When the data are a network: cycles, flag complexes and flows.' }
	] as const;
	const total = chapters.reduce((a, c) => a + c.minutes, 0);
	const href = (s: string) => `${resolve('/tutorial')}/${s}/`;

	// which chapters each part of the paper builds on (chapter numbers, 1-based)
	const needs = [
		{
			label: 'Study 1 · Markets',
			href: resolve('/markets'),
			icon: MarketsIcon,
			ch: [1, 2, 3, 4, 5, 6, 9]
		},
		{
			label: 'Study 2 · Accounting fraud',
			href: resolve('/fraud'),
			icon: FraudIcon,
			ch: [1, 2, 3, 4, 5, 7, 8, 9]
		},
		{
			label: 'Study 3 · Corporate failure',
			href: resolve('/bankruptcy'),
			icon: FailureIcon,
			ch: [1, 2, 3, 4, 7, 8, 9]
		},
		{
			label: 'Study 4 · Payment networks',
			href: resolve('/network'),
			icon: NetworkIcon,
			ch: [1, 2, 3, 4, 9, 10]
		},
		{
			label: 'Study 5 · Laundering rings',
			href: resolve('/laundering'),
			icon: LaunderingIcon,
			ch: [3, 9, 10]
		},
		{ label: 'Methods note', href: resolve('/paper'), icon: TestIcon, ch: [7, 8, 9] }
	];
</script>

<svelte:head>
	<title>Tutorial · phifa</title>
	<meta
		name="description"
		content="A ten-chapter interactive tutorial on everything the phifa paper uses: point clouds, Vietoris–Rips complexes, homology, persistence, landscapes, null models, Ball Mapper, testing maps, honest evaluation and graph cycles."
	/>
</svelte:head>

<section class="plate page-head head">
	<p class="eyebrow"><Icon icon={TutorialIcon} size={15} />Tutorial</p>
	<h1>Everything the paper assumes</h1>
	<p class="lede">
		Ten short chapters take you from a table of returns to the tests the paper runs. Each one states
		its goals, builds the idea with a live figure you can move, and ends with questions to check
		yourself. No topology is assumed: some linear algebra and a first course in statistics are
		enough.
	</p>
	<div class="facts ui">
		<span class="chip"><Icon icon={CheckListIcon} size={13} />{chapters.length} chapters</span>
		<span class="chip">
			<Icon icon={ClockIcon} size={13} />about {Math.round(total / 5) * 5} minutes
		</span>
		<span class="chip"><Icon icon={CpuIcon} size={13} />every figure computed in your browser</span>
	</div>
	<div class="cta">
		<a class="btn btn-primary" href={href(chapters[0].slug)}>
			Start with chapter 1<Icon icon={ArrowRightIcon} size={15} />
		</a>
		<a class="btn" href={resolve('/primer')}>
			<Icon icon={PlaygroundIcon} size={15} />Or play freely in the playground
		</a>
	</div>
</section>

<section class="plate parts">
	{#each parts as part, pi (part.name)}
		<div class="part">
			<div class="part-head">
				<p class="part-n ui">Part {['I', 'II', 'III', 'IV'][pi]}</p>
				<h2>{part.name}</h2>
				<p class="muted">{part.d}</p>
			</div>
			<ol class="cards">
				{#each chapters.filter((c) => c.part === part.name) as c (c.slug)}
					{@const k = chapters.indexOf(c) + 1}
					<li>
						<a class="card panel" href={href(c.slug)}>
							<span class="card-top ui">
								<span class="card-ico"><Icon icon={c.icon} size={20} /></span>
								<span class="card-n">Chapter {k}</span>
								<span class="card-min"><Icon icon={ClockIcon} size={12} />{c.minutes} min</span>
							</span>
							<span class="card-title">{c.title}</span>
							<span class="card-short">{c.short}</span>
							<span class="card-used ui"><Icon icon={PaperIcon} size={12} />{c.usedIn}</span>
						</a>
					</li>
				{/each}
			</ol>
		</div>
	{/each}
</section>

<section class="plate map">
	<h2>What each study builds on</h2>
	<p class="muted">
		If you want to read one study first, these are the chapters it relies on. A filled mark means
		the study uses the idea directly.
	</p>
	<div class="table-wrap">
		<table class="data needs">
			<thead>
				<tr>
					<th></th>
					{#each chapters as c, k (c.slug)}
						<th class="num" title={c.title}><a href={href(c.slug)}>{k + 1}</a></th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each needs as row (row.label)}
					<tr>
						<td>
							<a class="row-link" href={row.href}><Icon icon={row.icon} size={15} />{row.label}</a>
						</td>
						{#each chapters as c, k (c.slug)}
							<td class="num">
								{#if row.ch.includes(k + 1)}<span class="mark" title={c.title}>
										<Icon icon={DoneIcon} size={15} />
									</span>{:else}<span class="dot"></span>{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="figure-caption">
		Columns are chapters: {#each chapters as c, k (c.slug)}<span class="nowrap">
				{k + 1}
				{c.title}
			</span>{k < chapters.length - 1 ? ' · ' : '.'}{/each}
	</p>
</section>

<style>
	.head {
		padding-bottom: 1rem;
	}
	.head h1 {
		margin: 0.6rem 0 0.8rem;
	}
	.head .lede {
		max-width: 44rem;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		margin: 1.2rem 0 1.4rem;
	}
	.cta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}
	.parts {
		display: grid;
		gap: 2.6rem;
		padding-top: 2rem;
	}
	.part {
		display: grid;
		grid-template-columns: 15rem minmax(0, 1fr);
		gap: 1.5rem 2.5rem;
		border-top: 1px solid var(--line);
		padding-top: 1.6rem;
	}
	.part-n {
		font-size: 0.7rem;
		font-weight: 600;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--gold);
		margin: 0;
	}
	.part-head h2 {
		margin: 0.2rem 0 0.4rem;
	}
	.part-head p.muted {
		font-size: 0.95rem;
		text-wrap: pretty;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
		gap: 0.9rem;
	}
	.card {
		display: grid;
		gap: 0.45rem;
		height: 100%;
		padding: 1rem 1.1rem 1.05rem;
		background-image: none;
		color: var(--ink);
		transition:
			border-color 0.2s var(--ease),
			transform 0.2s var(--ease);
	}
	.card:hover {
		border-color: var(--line-strong);
		transform: translateY(-1px);
	}
	.card-top {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.card-ico {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.6rem;
		background: var(--gold-soft);
		color: var(--gold);
	}
	.card-n {
		font-size: 0.66rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		font-weight: 600;
		color: var(--ink-dim);
	}
	.card-min {
		margin-left: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	.card-title {
		font-family: var(--font-elegant);
		font-size: 1.4rem;
		font-weight: 600;
		line-height: 1.2;
		color: var(--ink-bright);
	}
	.card-short {
		font-size: 0.92rem;
		color: var(--ink-dim);
		line-height: 1.5;
	}
	.card-used {
		font-size: 0.72rem;
		color: var(--ink-faint);
		border-top: 1px solid var(--line-faint);
		padding-top: 0.45rem;
		margin-top: auto;
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.map {
		padding-top: 3.5rem;
		padding-bottom: 2rem;
	}
	.table-wrap {
		overflow-x: auto;
		margin-top: 1rem;
	}
	.needs th a {
		background: none;
		color: var(--gold);
	}
	.needs td.num,
	.needs th.num {
		text-align: center;
		width: 2.4rem;
	}
	.row-link {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		background: none;
		color: var(--ink);
		white-space: nowrap;
	}
	.row-link:hover {
		color: var(--gold-bright);
	}
	.mark {
		color: var(--teal);
		display: inline-flex;
	}
	.dot {
		display: inline-block;
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: var(--ink-ghost);
	}
	.nowrap {
		white-space: nowrap;
	}
	@media (max-width: 860px) {
		.part {
			grid-template-columns: 1fr;
		}
	}
</style>
