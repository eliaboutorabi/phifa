<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { chapters } from '#lib/tutorial/chapters.js';
	import {
		ArrowLeftIcon,
		ArrowRightIcon,
		ChevronDownIcon,
		ClockIcon,
		PaperIcon,
		GoalIcon,
		TutorialIcon
	} from '#lib/icons.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const slug = $derived(page.url.pathname.replace(/\/$/, '').split('/').pop() ?? '');
	const i = $derived(chapters.findIndex((c) => c.slug === slug));
	const ch = $derived(i >= 0 ? chapters[i] : null);
	const prev = $derived(i > 0 ? chapters[i - 1] : null);
	const next = $derived(i >= 0 && i < chapters.length - 1 ? chapters[i + 1] : null);
	const parts = ['Foundations', 'Persistence', 'Inference', 'Graphs'] as const;
	const href = (s: string) => `${resolve('/tutorial')}/${s}/`;

	// the chapter list folds into a menu on narrow screens; it closes when a chapter is chosen
	let menuOpen = $state(false);
	$effect(() => {
		void slug;
		menuOpen = false;
	});
</script>

{#if !ch}
	{@render children()}
{:else}
	<div class="wide tut">
		<aside class="side ui" aria-label="Tutorial chapters">
			<a class="side-home" href={resolve('/tutorial')}>
				<Icon icon={TutorialIcon} size={16} />Tutorial
			</a>
			{#each parts as part (part)}
				<p class="side-part">{part}</p>
				<ol>
					{#each chapters.filter((c) => c.part === part) as c (c.slug)}
						{@const k = chapters.indexOf(c)}
						<li>
							<a
								href={href(c.slug)}
								aria-current={c.slug === slug ? 'page' : undefined}
								class:done={k < i}
							>
								<span class="num">{k + 1}</span>{c.title}
							</a>
						</li>
					{/each}
				</ol>
			{/each}
		</aside>

		<article class="chapter">
			<details class="mnav ui" bind:open={menuOpen}>
				<summary>
					<Icon icon={TutorialIcon} size={15} />
					<span>Chapter {i + 1} of {chapters.length}</span>
					<Icon icon={ChevronDownIcon} size={14} />
				</summary>
				<ol>
					{#each chapters as c, k (c.slug)}
						<li>
							<a href={href(c.slug)} aria-current={c.slug === slug ? 'page' : undefined}>
								<span class="num">{k + 1}</span>{c.title}
							</a>
						</li>
					{/each}
				</ol>
			</details>
			<header class="ch-head">
				<p class="eyebrow"><Icon icon={ch.icon} size={15} />Chapter {i + 1} · {ch.part}</p>
				<h1>{ch.title}</h1>
				<p class="lede">{ch.short}</p>
				<div class="meta ui">
					<span class="chip"><Icon icon={ClockIcon} size={13} />{ch.minutes} min</span>
					<span class="chip"><Icon icon={PaperIcon} size={13} />{ch.usedIn}</span>
				</div>
				<div class="goals">
					<p class="goals-title ui"><Icon icon={GoalIcon} size={15} />In this chapter you will</p>
					<ul>
						{#each ch.goals as g (g)}<li>{g}</li>{/each}
					</ul>
				</div>
			</header>

			<div class="body">
				{@render children()}
			</div>

			<nav class="pager ui" aria-label="Chapter navigation">
				{#if prev}
					<a class="pg prev panel" href={href(prev.slug)}>
						<span class="dir"><Icon icon={ArrowLeftIcon} size={15} />Previous</span>
						<span class="pt">{prev.title}</span>
					</a>
				{:else}<span></span>{/if}
				{#if next}
					<a class="pg next panel" href={href(next.slug)}>
						<span class="dir">Next<Icon icon={ArrowRightIcon} size={15} /></span>
						<span class="pt">{next.title}</span>
					</a>
				{:else}
					<a class="pg next panel" href={resolve('/paper')}>
						<span class="dir">You are ready<Icon icon={ArrowRightIcon} size={15} /></span>
						<span class="pt">Read the paper</span>
					</a>
				{/if}
			</nav>
		</article>
	</div>
{/if}

<style>
	.tut {
		display: grid;
		grid-template-columns: 15.5rem minmax(0, 1fr);
		gap: 3rem;
		padding-top: 2.2rem;
	}
	.side {
		position: sticky;
		top: calc(var(--topbar-h) + 1.2rem);
		align-self: start;
		max-height: calc(100vh - var(--topbar-h) - 2rem);
		overflow-y: auto;
		font-size: 0.8rem;
		padding-right: 0.5rem;
	}
	.side-home {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		background: none;
		color: var(--ink-bright);
		font-weight: 600;
		margin-bottom: 0.6rem;
	}
	.side-part {
		font-size: 0.66rem;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--gold);
		margin: 1rem 0 0.3rem;
	}
	.side ol {
		list-style: none;
		margin: 0;
		padding: 0;
		border-left: 1px solid var(--line);
	}
	.side li a {
		display: flex;
		gap: 0.55rem;
		align-items: baseline;
		padding: 0.28rem 0.7rem;
		margin-left: -1px;
		border-left: 2px solid transparent;
		background: none;
		color: var(--ink-dim);
		line-height: 1.35;
	}
	.side li a:hover {
		color: var(--gold-bright);
	}
	.side li a[aria-current='page'] {
		color: var(--ink-bright);
		border-left-color: var(--gold);
		background: var(--gold-soft);
		font-weight: 600;
	}
	.side li a.done .num {
		color: var(--teal);
	}
	.num {
		font-variant-numeric: tabular-nums;
		color: var(--ink-faint);
		min-width: 1.1rem;
		text-align: right;
	}
	.chapter {
		max-width: 46rem;
		min-width: 0;
	}
	.ch-head h1 {
		margin-top: 0.5rem;
	}
	.meta {
		display: flex;
		gap: 0.4rem;
		flex-wrap: wrap;
		margin: -0.3rem 0 1.2rem;
	}
	.goals {
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		padding: 0.8rem 1.1rem 0.4rem;
		background: var(--bg-1);
		margin-bottom: 2rem;
	}
	.goals-title {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-weight: 600;
		color: var(--ink-bright);
		margin: 0 0 0.3rem;
	}
	.goals ul {
		margin: 0;
		padding-left: 1.2rem;
		font-size: 0.95rem;
		list-style: disc;
	}
	.goals li::marker {
		color: var(--gold);
	}
	.goals li {
		margin-bottom: 0.3rem;
	}
	.body :global(h2) {
		font-size: 1.75rem;
		margin-top: 2.6rem;
	}
	.body :global(h3) {
		margin-top: 1.8rem;
	}
	.body :global(ul:not([class])),
	.body :global(ol:not([class])) {
		padding-left: 1.4rem;
		margin: 0.8rem 0 1.2rem;
	}
	.body :global(ul:not([class])) {
		list-style: disc;
	}
	.body :global(ol:not([class])) {
		list-style: decimal;
	}
	.body :global(ul:not([class]) > li),
	.body :global(ol:not([class]) > li) {
		margin: 0.45rem 0;
		padding-left: 0.2rem;
	}
	.body :global(li::marker) {
		color: var(--gold);
		font-family: var(--font-ui);
		font-size: 0.85em;
	}
	/* wide figures grow to the right only, into the space the sidebar leaves */
	.body :global(figure.wide-fig) {
		margin-left: 0;
		margin-right: calc(-1 * max(0rem, min(100vw, 78rem) - 68rem));
	}
	/* ---- demo furniture shared by the chapters ---- */
	.body :global(.demo) {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.2rem 1.4rem;
		align-items: start;
	}
	.body :global(.demo.three) {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.body :global(.demo.one) {
		grid-template-columns: minmax(0, 1fr);
	}
	/* no upper-casing: labels carry Greek letters (β, ε, τ) that must not turn into capitals */
	.body :global(.pane-title) {
		font-family: var(--font-ui);
		font-size: 0.78rem;
		font-weight: 600;
		letter-spacing: 0.01em;
		color: var(--ink-dim);
		margin: 0 0 0.35rem;
	}
	.body :global(.controls) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.7rem 1.2rem;
		align-items: end;
	}
	.body :global(.controls label.control) {
		flex: 1 1 10rem;
		min-width: 9rem;
	}
	.body :global(.controls .btns) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.body :global(.readouts) {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
		gap: 0.6rem;
		border-top: 1px solid var(--line-faint);
		padding-top: 0.7rem;
	}
	.body :global(.readouts > div) {
		display: grid;
		gap: 0.15rem;
	}
	.body :global(.readouts b) {
		font-family: var(--font-elegant);
		font-size: 1.45rem;
		font-weight: 600;
		line-height: 1.1;
		color: var(--ink-bright);
		font-variant-numeric: lining-nums tabular-nums;
	}
	.body :global(.readouts b.gold) {
		color: var(--gold-bright);
	}
	.body :global(.readouts b.teal) {
		color: var(--teal);
	}
	.body :global(.readouts b.rose) {
		color: var(--rose);
	}
	.body :global(.readouts span) {
		font-family: var(--font-ui);
		font-size: 0.72rem;
		letter-spacing: 0.01em;
		color: var(--ink-faint);
	}
	.body :global(.val) {
		font-variant-numeric: tabular-nums;
		color: var(--ink-bright);
	}
	.body :global(.katex-display) {
		overflow-x: auto;
		overflow-y: hidden;
		padding: 0.3rem 0;
	}
	.body :global(.progress) {
		height: 3px;
		background: var(--line-faint);
		border-radius: 2px;
		overflow: hidden;
	}
	.body :global(.progress > i) {
		display: block;
		height: 100%;
		background: var(--gold);
		transition: width 0.15s linear;
	}
	@media (max-width: 640px) {
		.body :global(.demo),
		.body :global(.demo.three) {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.pager {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-top: 3.5rem;
	}
	/* chapter menu for narrow screens */
	.mnav {
		display: none;
		position: relative;
		margin-bottom: 1.4rem;
		font-size: 0.78rem;
	}
	.mnav summary {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		list-style: none;
		cursor: pointer;
		padding: 0.4rem 0.8rem 0.4rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--bg-1);
		color: var(--ink);
		font-weight: 500;
		user-select: none;
	}
	.mnav summary::-webkit-details-marker {
		display: none;
	}
	.mnav summary :global(.ico:last-child) {
		color: var(--ink-faint);
		transition: transform 0.2s var(--ease);
	}
	.mnav[open] summary :global(.ico:last-child) {
		transform: rotate(180deg);
	}
	.mnav ol {
		position: absolute;
		z-index: 30;
		top: calc(100% + 0.4rem);
		left: 0;
		width: min(20rem, 100%);
		list-style: none;
		margin: 0;
		padding: 0.35rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--bg-1);
		box-shadow: var(--shadow-pop);
		animation: drop 0.18s var(--ease-out);
	}
	.mnav li a {
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
		padding: 0.42rem 0.6rem;
		border-radius: var(--radius-xs);
		background: none;
		color: var(--ink-dim);
	}
	.mnav li a:hover {
		background: var(--hover);
		color: var(--ink-bright);
	}
	.mnav li a[aria-current='page'] {
		color: var(--ink-bright);
		background: var(--gold-soft);
		font-weight: 600;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}
	.pg {
		display: grid;
		gap: 0.2rem;
		padding: 0.9rem 1.1rem;
		background-image: none;
		color: var(--ink);
		transition: border-color 0.2s var(--ease);
	}
	.pg:hover {
		border-color: var(--line-strong);
	}
	.pg.next {
		text-align: right;
	}
	.dir {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.72rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--gold);
	}
	.next .dir {
		justify-content: flex-end;
	}
	.pt {
		font-family: var(--font-elegant);
		font-size: 1.25rem;
		font-weight: 600;
		color: var(--ink-bright);
	}
	@media (max-width: 980px) {
		.tut {
			grid-template-columns: minmax(0, 1fr);
			padding-top: 1.4rem;
		}
		.side {
			display: none;
		}
		.mnav {
			display: block;
		}
	}
	@media (max-width: 560px) {
		.pager {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.6rem;
		}
		.pt {
			font-size: 1.12rem;
		}
	}
</style>
